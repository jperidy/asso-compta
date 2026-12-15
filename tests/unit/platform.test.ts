import { describe, expect, it } from 'vitest';
import { appsOf, canOpen, countersByApp, shortcutsFor } from '#lib/domain/platform';

const context = { disabledModules: [] as string[], hasArchives: true, worktime: true };
const editor = { role: 'EDITOR', permissions: '' };

describe('platform', () => {
	it('opens every application but the administration to an editor', () => {
		const ids = appsOf(editor, context).map((app) => app.id);
		expect(ids).toContain('tresorerie');
		expect(ids).not.toContain('administration');
		expect(appsOf({ role: 'ADMIN', permissions: '' }, context).map((app) => app.id)).toContain(
			'administration'
		);
	});

	it('follows the areas refused to a person', () => {
		const ids = appsOf({ role: 'EDITOR', permissions: 'banque:none,caisse:none,emprunts:none' }, context).map(
			(app) => app.id
		);
		expect(ids).not.toContain('tresorerie');
		expect(ids).toContain('depenses');
	});

	it('hides what a disabled module or an empty archive holds', () => {
		const off = { ...context, disabledModules: ['comptoir', 'budget'], hasArchives: false };
		expect(canOpen(editor, off, '/comptoir')).toBe(false);
		expect(canOpen(editor, off, '/archives')).toBe(false);
		expect(appsOf(editor, off).map((app) => app.id)).not.toContain('budget');
		const caisse = appsOf(editor, off).find((app) => app.id === 'caisse');
		expect(caisse?.tabs.map((tab) => tab.label)).toEqual(['Comptages']);
	});

	it('gives an employee account the team application only', () => {
		const staff = { role: 'STAFF', permissions: '' };
		expect(appsOf(staff, context).map((app) => app.id)).toEqual(['equipe']);
		expect(appsOf(staff, { ...context, worktime: false })).toEqual([]);
		expect(shortcutsFor(staff, context).map((s) => s.label)).toEqual(['Saisir mes heures']);
	});

	it('offers no writing shortcut to a read-only profile', () => {
		const viewer = { role: 'VIEWER', permissions: '' };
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
