import { describe, expect, it } from 'vitest';
import { sameSiret, similarNames } from '#lib/domain/contact-names';

describe('similar contact names', () => {
	it('ignores order, case and accents', () => {
		expect(similarNames('MARTIN Alice', 'Alice Martin')).toBe(true);
		expect(similarNames('École des Mouettes', 'ecole  des mouettes')).toBe(true);
	});

	it('keeps different names apart', () => {
		expect(similarNames('Alice Martin', 'Alice Martine')).toBe(false);
		expect(similarNames('', '')).toBe(false);
	});

	it('also spots the same SIRET, whatever the spaces, and never an empty one', () => {
		expect(sameSiret('123 456 789 00012', '12345678900012')).toBe(true);
		expect(sameSiret('', '')).toBe(false);
		expect(sameSiret('12345678900012', '98765432100019')).toBe(false);
	});
});
