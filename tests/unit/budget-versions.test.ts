import { describe, expect, it } from 'vitest';
import { differences, parseSnapshot } from '#lib/domain/budget-versions';

describe('budget versions', () => {
	it('reads a frozen snapshot, tolerating missing parts', () => {
		expect(parseSnapshot('{}')).toEqual({ amounts: [], variables: [] });
	});

	it('lists what changed since, the biggest first, and ignores equal lines', () => {
		const frozen = [
			{ lineId: 1, amountCents: 1000 },
			{ lineId: 2, amountCents: 500 },
			{ lineId: 3, amountCents: 200 }
		];
		const current = [
			{ lineId: 1, amountCents: 1000 },
			{ lineId: 2, amountCents: 900 },
			{ lineId: 4, amountCents: -2000 }
		];
		expect(differences(frozen, current)).toEqual([
			{ lineId: 4, frozenCents: 0, currentCents: -2000, deltaCents: -2000 },
			{ lineId: 2, frozenCents: 500, currentCents: 900, deltaCents: 400 },
			{ lineId: 3, frozenCents: 200, currentCents: 0, deltaCents: -200 }
		]);
	});
});
