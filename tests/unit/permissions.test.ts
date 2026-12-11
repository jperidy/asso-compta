import { describe, expect, it } from 'vitest';
import {
	areaOf,
	canWrite,
	canSee,
	levelForPath,
	levelOn,
	parsePermissions,
	serializePermissions
} from '#lib/domain/permissions';

describe('user permissions', () => {
	it('keeps the profile as the ceiling', () => {
		expect(levelOn('EDITOR', '', 'banque')).toBe('write');
		expect(levelOn('VIEWER', '', 'banque')).toBe('read');
		expect(levelOn('ACCOUNTANT', 'banque:write', 'banque')).toBe('read');
		expect(canWrite('ACCOUNTANT')).toBe(false);
		expect(canWrite('EDITOR')).toBe(true);
		expect(levelOn('VIEWER', 'banque:write', 'banque')).toBe('read');
		expect(levelOn('EDITOR', 'banque:read', 'banque')).toBe('read');
		expect(levelOn('EDITOR', 'banque:none', 'banque')).toBe('none');
		expect(levelOn('ADMIN', 'banque:none', 'banque')).toBe('write');
	});

	it('finds the area of a path and leaves the others open', () => {
		expect(areaOf('/depenses/3/banque')?.id).toBe('depenses');
		expect(areaOf('/banque')?.id).toBe('banque');
		expect(areaOf('/banquet')).toBeUndefined();
		expect(levelForPath('EDITOR', 'depenses:none', '/aide')).toBe('write');
		expect(levelForPath('EDITOR', 'depenses:none', '/depenses/3')).toBe('none');
		expect(canSee('EDITOR', 'ventes:none', '/ventes?type=devis')).toBe(false);
		expect(canSee('EDITOR', 'ventes:none', '/depenses')).toBe(true);
	});

	it('ignores what it does not know and stores only the exceptions', () => {
		expect(parsePermissions('banque:read,inconnu:write,caisse:bof,budget:none')).toEqual({
			banque: 'read',
			budget: 'none'
		});
		expect(
			serializePermissions({ banque: 'write', caisse: 'read', budget: 'none' }, 'EDITOR')
		).toBe('caisse:read,budget:none');
	});
});
