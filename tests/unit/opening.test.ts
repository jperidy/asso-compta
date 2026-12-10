import { describe, expect, it } from 'vitest';
import { assertBalanced } from '#lib/domain/accounting';
import { openingLines } from '#lib/domain/opening';

describe('openingLines', () => {
	it('balances with a credit carried forward when assets exceed debts', () => {
		const lines = openingLines([
			{ accountCode: '512', side: 'debit', cents: 90000 },
			{ accountCode: '401', side: 'credit', cents: 20000 },
			{ accountCode: '53', side: 'debit', cents: 0 }
		]);
		expect(lines).toEqual([
			{ accountCode: '512', debitCents: 90000, creditCents: 0 },
			{ accountCode: '401', debitCents: 0, creditCents: 20000 },
			{ accountCode: '110', debitCents: 0, creditCents: 70000 }
		]);
		expect(() => assertBalanced(lines)).not.toThrow();
	});

	it('carries a debit when debts exceed assets', () => {
		const lines = openingLines([
			{ accountCode: '512', side: 'debit', cents: 1000 },
			{ accountCode: '164', side: 'credit', cents: 5000 }
		]);
		expect(lines.at(-1)).toEqual({ accountCode: '119', debitCents: 4000, creditCents: 0 });
	});

	it('adds nothing when the rows already balance', () => {
		const lines = openingLines([
			{ accountCode: '512', side: 'debit', cents: 1000 },
			{ accountCode: '164', side: 'credit', cents: 1000 }
		]);
		expect(lines).toHaveLength(2);
	});
});
