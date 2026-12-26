import { describe, expect, it } from 'vitest';
import { readCriteria, readFilter } from '#lib/server/audience-form';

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

describe('the filter of a list', () => {
	const read = (query: string) => readFilter(new URLSearchParams(query));
	it('keeps an incomplete line and says what it lacks', () => {
		expect(read('row=0&kind_0=person&has_0=yes').rows).toEqual([
			{
				key: 0,
				criterion: { kind: 'person', has: true, traits: [] },
				problem: expect.stringContaining('au moins une valeur')
			}
		]);
	});
	it('adds and removes a line with the buttons of the form', () => {
		const shown = 'row=0&kind_0=membership&has_0=yes&row=3&kind_3=licence&has_3=no';
		const more = read(`${shown}&ajouter=purchase`);
		expect(more.added).toBe(4);
		expect(more.rows.map((r) => r.criterion.kind)).toEqual(['membership', 'licence', 'purchase']);
		expect(read(`${shown}&retirer=0`).rows.map((r) => r.key)).toEqual([3]);
	});
	it('reports a line it cannot read', () => {
		expect(read('row=0&kind_0=nothing&has_0=yes')).toEqual({
			rows: [],
			added: null,
			unreadable: true
		});
		expect(read('row=x&kind_x=licence&has_x=yes').unreadable).toBe(true);
		expect(read('ajouter=nothing').rows).toEqual([]);
	});
});
