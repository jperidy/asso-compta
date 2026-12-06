import { describe, expect, it } from 'vitest';
import { isEnabled, moduleOf, parseDisabled, serializeDisabled } from '#lib/domain/modules';

describe('modules', () => {
	it('keeps only known ids, in registry order', () => {
		expect(parseDisabled('budget, nope,banque')).toEqual(['budget', 'banque']);
		expect(serializeDisabled(['budget', 'banque', 'x'])).toBe('banque,budget');
	});

	it('finds the module of a path without matching look-alikes', () => {
		expect(moduleOf('/banque/operations/3')?.id).toBe('banque');
		expect(moduleOf('/banquet')).toBeUndefined();
		expect(moduleOf('/reglages/ventes-externes')?.id).toBe('ventes-externes');
		expect(moduleOf('/reglages/modules')).toBeUndefined();
	});

	it('only blocks disabled modules', () => {
		expect(isEnabled('/banque', ['banque'])).toBe(false);
		expect(isEnabled('/budget', ['banque'])).toBe(true);
		expect(isEnabled('/ventes', ['banque', 'budget'])).toBe(true);
	});
});
