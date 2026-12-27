import { describe, expect, it } from 'vitest';
import { accessTemplates, serializeAccess } from '#lib/domain/permissions';
import { appsOf, canOpen, countersByApp, shortcutsFor, mainOf } from '#lib/domain/platform';

const context = { disabledModules: [] as string[], hasArchives: true, worktime: true };
const editor = {
	access: serializeAccess(accessTemplates.find((t) => t.id === 'direction')!.levels)
};
const admin = { access: serializeAccess(accessTemplates[0]!.levels) };

describe('platform', () => {
	it('opens every application but the administration to an editor', () => {
		const ids = appsOf(editor, context).map((app) => app.id);
		expect(ids).toContain('tresorerie');
		expect(ids).not.toContain('administration');
		expect(appsOf(admin, context).map((app) => app.id)).toContain('administration');
	});

	it('follows the areas refused to a person', () => {
		const ids = appsOf({ access: 'depenses:write,ventes:write' }, context).map((app) => app.id);
		expect(ids).toEqual(['depenses', 'ventes']);
	});

	it('hides what a disabled module or an empty archive holds', () => {
		const off = { ...context, disabledModules: ['comptoir', 'budget'], hasArchives: false };
		expect(canOpen(editor, off, '/comptoir')).toBe(false);
		expect(canOpen(editor, off, '/archives')).toBe(false);
		expect(appsOf(editor, off).map((app) => app.id)).not.toContain('budget');
		const sales = appsOf(editor, off).find((app) => app.id === 'ventes');
		// Without the till, counting the cash keeps a tab of its own
		expect(sales?.tabs.map((tab) => tab.label)).not.toContain('Caisse du jour');
		expect(sales?.tabs.map((tab) => tab.label)).toContain('Comptages');
		expect(
			appsOf(editor, context)
				.find((app) => app.id === 'ventes')
				?.tabs.map((tab) => tab.label)
		).not.toContain('Comptages');
		expect(mainOf(sales, editor, off)).toBeUndefined();
	});

	it('offers to open the till to whoever may use it, on every page of the sales', () => {
		const offered = (access: string) => {
			const user = { access };
			return mainOf(
				appsOf(user, context).find((app) => app.id === 'ventes'),
				user,
				context
			)?.href;
		};
		expect(offered('ventes:read,caisse:limited')).toBe('/comptoir');
		expect(offered('ventes:write')).toBeUndefined();
		expect(offered('ventes:write,caisse:read')).toBeUndefined();
		expect(shortcutsFor({ access: 'caisse:limited' }, context).map((s) => s.href)).toEqual([
			'/comptoir'
		]);
	});

	it('gives an employee account its own hours only, not the team planning', () => {
		const staff = { access: 'equipe:limited' };
		expect(appsOf(staff, context).map((app) => app.id)).toEqual(['mes-heures']);
		expect(appsOf({ access: 'equipe:read' }, context).map((app) => app.id)).toEqual([
			'equipe',
			'mes-heures'
		]);
		expect(
			appsOf({ access: 'equipe:read' }, { ...context, ownTime: false }).map((a) => a.id)
		).toEqual(['equipe']);
		expect(appsOf(staff, { ...context, worktime: false })).toEqual([]);
		expect(shortcutsFor(staff, context).map((s) => s.label)).toEqual(['Saisir mes heures']);
	});

	it('offers no writing shortcut to a read-only profile', () => {
		const viewer = { access: 'depenses:read,ventes:read,tresorerie:read' };
		expect(shortcutsFor(viewer, context)).toEqual([]);
		expect(shortcutsFor(editor, context).map((s) => s.label)).toContain('Ajouter une dépense');
		expect(shortcutsFor(null, context)).toEqual([]);
	});

	it('adds the menu counters up by application', () => {
		expect(
			countersByApp({
				'/depenses': 3,
				'/ventes?type=factures': 2,
				'/caisse': 1,
				'/banque': 4,
				'/inventaire': 0
			})
		).toEqual({ depenses: 3, ventes: 2, tresorerie: 5 });
	});
});
