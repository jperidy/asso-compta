import { describe, expect, it } from 'vitest';
import { legacyAccess } from '#lib/domain/legacy-access';
import {
	accessTemplates,
	canSee,
	canWrite,
	isAdmin,
	levelForPath,
	levelOnApp,
	mergeAccess,
	parseAccess,
	serializeAccess
} from '#lib/domain/permissions';

describe('access by application', () => {
	it('reads and writes the table, dropping what it does not know', () => {
		expect(parseAccess('caisse:limited,depenses:write,nope:write,budget:huge,ventes:none')).toEqual(
			{
				caisse: 'limited',
				depenses: 'write'
			}
		);
		expect(serializeAccess({ depenses: 'write', caisse: 'limited', budget: 'none' })).toBe(
			'depenses:write,caisse:limited'
		);
		expect(parseAccess(null)).toEqual({});
	});

	it('finds the level of a path from its application and leaves the others open', () => {
		const access = 'tresorerie:read,caisse:limited';
		expect(levelForPath(access, '/banque/operations')).toBe('read');
		expect(levelForPath(access, '/caisse/controles')).toBe('read');
		expect(levelForPath(access, '/caisse/comptage/3')).toBe('limited');
		expect(levelForPath(access, '/depenses/3')).toBe('none');
		expect(levelForPath(access, '/aide')).toBe('limited');
		expect(levelForPath('depenses:write', '/profil')).toBe('write');
		expect(levelForPath('', '/profil')).toBe('read');
		expect(canSee(access, '/ventes?type=devis')).toBe(false);
		expect(canWrite(access, '/banque')).toBe(false);
		expect(canWrite('depenses:write', '/depenses/nouvelle')).toBe(true);
	});

	it('knows the administrators', () => {
		expect(isAdmin({ access: 'administration:write' })).toBe(true);
		expect(isAdmin({ access: 'administration:read' })).toBe(false);
		expect(isAdmin(null)).toBe(false);
		expect(levelOnApp('administration:write', 'depenses')).toBe('none');
	});

	it('keeps the highest level when templates are combined', () => {
		const accueil = accessTemplates.find((t) => t.id === 'accueil')!.levels;
		const responsable = accessTemplates.find((t) => t.id === 'responsable')!.levels;
		const merged = mergeAccess(accueil, responsable);
		expect(merged.caisse).toBe('limited');
		expect(merged.budget).toBe('write');
		expect(merged.materiel).toBe('write');
		expect(merged.partenaires).toBe('limited');
	});

	it('gives only known applications and levels in every template', () => {
		for (const template of accessTemplates) {
			expect(serializeAccess(template.levels)).toBe(
				Object.entries(parseAccess(serializeAccess(template.levels)))
					.map(([id, level]) => `${id}:${level}`)
					.join(',')
			);
		}
		expect(
			accessTemplates.find((t) => t.id === 'direction')!.levels.administration
		).toBeUndefined();
	});
});

describe('conversion of the legacy roles', () => {
	const account = { permissions: '', timeAccess: '', hasEmployee: false };

	it('turns an administrator into complete access everywhere', () => {
		const access = parseAccess(legacyAccess({ ...account, role: 'ADMIN' }));
		expect(access.administration).toBe('write');
		expect(access.tresorerie).toBe('write');
		expect(access.equipe).toBe('write');
	});

	it('keeps the exceptions of an editor, an application taking its lowest area', () => {
		const access = parseAccess(
			legacyAccess({ ...account, role: 'EDITOR', permissions: 'banque:read,budget:none' })
		);
		expect(access.tresorerie).toBe('read');
		expect(access.budget).toBeUndefined();
		expect(access.depenses).toBe('write');
		expect(access.administration).toBeUndefined();
		expect(access.equipe).toBeUndefined();
	});

	it('reads for a viewer and an accountant, and never gives more than the profile', () => {
		const access = parseAccess(
			legacyAccess({ ...account, role: 'ACCOUNTANT', permissions: 'depenses:write' })
		);
		expect(access.depenses).toBe('read');
		expect(access.comptabilite).toBe('read');
	});

	it('keeps an employee account to the team application', () => {
		expect(legacyAccess({ ...account, role: 'STAFF', hasEmployee: true })).toBe(
			'equipe:limited,actions:limited'
		);
	});

	it('follows the working-time access', () => {
		expect(
			parseAccess(legacyAccess({ ...account, role: 'VIEWER', timeAccess: 'BOARD' })).equipe
		).toBe('read');
		expect(
			parseAccess(legacyAccess({ ...account, role: 'EDITOR', timeAccess: 'DIRECTOR' })).equipe
		).toBe('write');
		expect(
			parseAccess(legacyAccess({ ...account, role: 'VIEWER', hasEmployee: true })).equipe
		).toBe('limited');
	});
});
