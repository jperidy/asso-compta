import { describe, expect, it } from 'vitest';
import { assertBalanced } from '#lib/domain/accounting';
import { carryForward, ledgerChecks } from '#lib/domain/closing';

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

describe('ledger checks before closing', () => {
	const line = (accountCode: string, date: string, debitCents: number, creditCents = 0) => ({
		accountCode,
		date,
		debitCents,
		creditCents
	});

	it('finds a cash account that went below zero, on its lowest day', () => {
		const checks = ledgerChecks([
			line('53', '2027-01-01', 1000),
			line('53', '2027-02-01', 0, 1500),
			line('53', '2027-02-02', 0, 200),
			line('53', '2027-03-01', 5000)
		]);
		expect(checks.cashLowest).toEqual({ accountCode: '53', date: '2027-02-02', cents: -700 });
		expect(ledgerChecks([line('53', '2027-01-01', 1000)]).cashLowest).toBeNull();
	});

	it('does not let one till make good another one in credit', () => {
		const checks = ledgerChecks([
			line('531', '2027-01-01', 5000),
			line('532', '2027-01-02', 0, 300)
		]);
		expect(checks.cashLowest).toEqual({ accountCode: '532', date: '2027-01-02', cents: -300 });
	});

	it('reports the previous result left in 120, the uncleared and waiting accounts, and balances on the wrong side', () => {
		const checks = ledgerChecks([
			line('120', '2027-01-01', 0, 48381),
			line('471', '2027-05-01', 300),
			line('58', '2027-12-31', 0, 1000),
			line('5118', '2027-08-01', 15000),
			line('6333', '2027-01-01', 0, 22),
			line('6037', '2027-01-01', 0, 900),
			line('706', '2027-01-01', 50)
		]);
		expect(checks.unallocatedCents).toBe(-48381);
		expect(checks.uncleared).toEqual([{ accountCode: '471', netCents: 300 }]);
		expect(checks.transit).toEqual([{ accountCode: '58', netCents: -1000 }]);
		expect(checks.waiting).toEqual([{ accountCode: '5118', netCents: 15000 }]);
		expect(checks.wrongSide.map((row) => row.accountCode)).toEqual(['6333', '706']);
	});
});
