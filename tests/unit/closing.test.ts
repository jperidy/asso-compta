import { describe, expect, it } from 'vitest';
import { assertBalanced } from '#lib/domain/accounting';
import { carryForward } from '#lib/domain/closing';

describe('carryForward', () => {
	it('keeps the balance sheet and moves a profit to 120', () => {
		const lines = carryForward([
			{ accountCode: '512', netCents: 8000 },
			{ accountCode: '401', netCents: -3000 },
			{ accountCode: '706', netCents: -7000 },
			{ accountCode: '606', netCents: 2000 }
		]);
		expect(lines).toEqual([
			{ accountCode: '512', debitCents: 8000, creditCents: 0 },
			{ accountCode: '401', debitCents: 0, creditCents: 3000 },
			{ accountCode: '120', debitCents: 0, creditCents: 5000 }
		]);
		expect(() => assertBalanced(lines)).not.toThrow();
	});

	it('moves a loss to 129 and skips empty accounts', () => {
		const lines = carryForward([
			{ accountCode: '401', netCents: -5000 },
			{ accountCode: '606', netCents: 5000 },
			{ accountCode: '53', netCents: 0 }
		]);
		expect(lines).toEqual([
			{ accountCode: '401', debitCents: 0, creditCents: 5000 },
			{ accountCode: '129', debitCents: 5000, creditCents: 0 }
		]);
	});

	it('opens nothing when nothing moved', () => {
		expect(carryForward([])).toEqual([]);
	});
});
