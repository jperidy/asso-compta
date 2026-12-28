import { describe, expect, it } from 'vitest';
import { shortList, wholeGroups } from '#lib/domain/inventory';

const groups = [
	{ label: 'Parc : Dériveurs', ids: [1, 2] },
	{ label: 'Famille : Voile', ids: [1, 2, 3] },
	{ label: 'Parc : Moteurs', ids: [4, 5] },
	{ label: 'Ensemble : Seul', ids: [6] }
];

describe('equipment of an action', () => {
	it('names the largest groups covered entirely, once', () => {
		expect(wholeGroups([1, 2, 3, 4], groups)).toEqual({ whole: ['Famille : Voile'], rest: [4] });
		expect(wholeGroups([2, 1, 4, 5], groups)).toEqual({
			whole: ['Parc : Dériveurs', 'Parc : Moteurs'],
			rest: []
		});
		expect(wholeGroups([1, 6], groups)).toEqual({ whole: [], rest: [1, 6] });
	});

	it('shortens a long list of names, without hiding a single one', () => {
		expect(shortList(['a', 'b', 'c', 'd'])).toBe('a, b, c, d');
		expect(shortList(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c et 2 autres');
	});
});
