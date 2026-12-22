import { describe, expect, it } from 'vitest';
import { allocationProblem, spread, spreadProblem } from '#lib/domain/allocation';

describe('allocation rules', () => {
	it('accepts what is left, no more, in the same sense', () => {
		expect(allocationProblem(5000, 10_000)).toBeNull();
		expect(allocationProblem(10_000, 10_000)).toBeNull();
		expect(allocationProblem(10_001, 10_000)).toContain('dépasse');
		expect(allocationProblem(-500, 10_000)).toContain('même sens');
		expect(allocationProblem(0, 10_000)).toContain('montant');
		expect(allocationProblem(100, 0)).toContain('entièrement');
		expect(allocationProblem(-500, -1000)).toBeNull();
	});

	it('spreads equally, the first records taking the remaining cents', () => {
		const members = [1, 2, 3].map((id) => ({ id, valueCents: 0 }));
		expect([...spread(1000, members, 'equal').values()]).toEqual([334, 333, 333]);
	});

	it('spreads by value, and equally when nothing has a value', () => {
		const members = [
			{ id: 1, valueCents: 3000 },
			{ id: 2, valueCents: 1000 }
		];
		expect([...spread(1000, members, 'value').values()]).toEqual([750, 250]);
		const none = members.map((m) => ({ ...m, valueCents: 0 }));
		expect([...spread(1001, none, 'value').values()]).toEqual([501, 500]);
	});

	it('spreads a credit the same way, with the same sign', () => {
		const members = [1, 2].map((id) => ({ id, valueCents: 0 }));
		expect([...spread(-101, members, 'equal').values()]).toEqual([-51, -50]);
	});

	it('checks a typed spread against the total', () => {
		expect(
			spreadProblem(
				100,
				new Map([
					[1, 60],
					[2, 40]
				])
			)
		).toBeNull();
		expect(
			spreadProblem(
				100,
				new Map([
					[1, 60],
					[2, 50]
				])
			)
		).toContain('dépassent');
		expect(spreadProblem(100, new Map([[1, 10]]))).toContain('n’atteignent pas');
	});
});
