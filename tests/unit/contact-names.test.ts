import { describe, expect, it } from 'vitest';
import { findSimilar, similarNames } from '#lib/domain/contact-names';

describe('similar contact names', () => {
	it('ignores order, case and accents', () => {
		expect(similarNames('MARTIN Alice', 'Alice Martin')).toBe(true);
		expect(similarNames('École des Mouettes', 'ecole  des mouettes')).toBe(true);
	});

	it('keeps different names apart', () => {
		expect(similarNames('Alice Martin', 'Alice Martine')).toBe(false);
		expect(similarNames('', '')).toBe(false);
	});

	it('lists the other contacts that read the same, not the contact itself', () => {
		const contacts = [{ name: 'Alice Martin' }, { name: 'Station du port' }];
		expect(findSimilar('MARTIN ALICE', contacts)).toEqual([{ name: 'Alice Martin' }]);
		expect(findSimilar('Alice Martin', contacts)).toEqual([]);
	});
});
