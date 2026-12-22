import { describe, expect, it } from 'vitest';
import { lineStateHelp, lineStates, preferOptions, usualTargets } from '#lib/domain/bank';

describe('bank line states', () => {
	it('explains every state shown to the user', () => {
		for (const state of Object.keys(lineStates)) {
			expect(lineStateHelp[state as keyof typeof lineStates].length).toBeGreaterThan(10);
		}
	});
});

describe('usual classification targets', () => {
	it('ranks the rule first, then the most frequent past choices without repeats', () => {
		expect(
			usualTargets('category:1', ['category:2', 'category:3', 'category:2', 'category:1'])
		).toEqual(['category:1', 'category:2', 'category:3']);
	});

	it('is empty without any rule or history, and caps the list', () => {
		expect(usualTargets(null, [])).toEqual([]);
		expect(usualTargets(null, ['a', 'b', 'c', 'd', 'e'], 2)).toHaveLength(2);
	});

	it('moves the preferred options after the empty choice and keeps the rest in order', () => {
		const options: [string, string][] = [
			['', 'Choisir'],
			['category:1', 'A'],
			['category:2', 'B'],
			['category:3', 'C']
		];
		expect(preferOptions(options, ['category:3', 'category:9']).map(([v]) => v)).toEqual([
			'',
			'category:3',
			'category:1',
			'category:2'
		]);
		expect(preferOptions(options, [])).toEqual(options);
	});
});
