import { describe, expect, it } from 'vitest';
import { readCriteria } from '#lib/server/audience-form';

const form = (...entries: [string, string][]) => {
	const data = new FormData();
	for (const [name, value] of entries) data.append(name, value);
	return data;
};

describe('the form of an audience', () => {
	it('reads each line with its own fields, whatever lines were removed', () => {
		expect(
			readCriteria(
				form(
					['row', '0'],
					['kind_0', 'membership'],
					['has_0', 'no'],
					['types_0', 'Carte'],
					['years_0', 'current'],
					['years_0', '2025'],
					['row', '4'],
					['kind_4', 'group'],
					['has_4', 'yes'],
					['groups_4', '7'],
					['years_9', '2020']
				)
			)
		).toEqual([
			{ kind: 'membership', has: false, types: ['Carte'], years: ['current', '2025'], states: [] },
			{ kind: 'group', has: true, groups: [7] }
		]);
		expect(readCriteria(form())).toEqual([]);
	});
	it('refuses an incomplete or unknown line', () => {
		expect(() => readCriteria(form(['row', '0'], ['kind_0', 'person'], ['has_0', 'yes']))).toThrow(
			/au moins une valeur/
		);
		expect(() => readCriteria(form(['row', '0'], ['kind_0', 'licence']))).toThrow(/pas valide/);
	});
});
