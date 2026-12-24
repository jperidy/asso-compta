import { describe, expect, it } from 'vitest';
import {
	duplicateInvoices,
	modeTotals,
	monthlyGaps,
	setAside,
	overduePayments,
	type InvoiceFact,
	type PaymentFact
} from '#lib/domain/collection-checks';

const payment = (
	id: number,
	date: string,
	amountCents: number,
	method: PaymentFact['method'],
	linked = false
): PaymentFact => ({ id, date, amountCents, method, linked, reference: '' });

const invoice = (
	id: number,
	contactName: string,
	date: string,
	totalCents: number
): InvoiceFact => ({
	id,
	contactId: id,
	contactName,
	date,
	totalCents,
	reference: `R${id}`
});

describe('monthly gaps', () => {
	it('compares payments with the remittances of the bank and accumulates the gap', () => {
		const gaps = monthlyGaps(
			[
				payment(1, '2027-01-10', 10000, 'CARD'),
				payment(2, '2027-02-10', 5000, 'CARD'),
				payment(3, '2027-01-12', 3000, 'CHEQUE'),
				payment(4, '2027-01-12', 700, 'CASH')
			],
			[
				{ id: 1, date: '2027-01-11', amountCents: 9000, label: 'REMISE CB 1 - NB0002/1' },
				{ id: 2, date: '2027-02-12', amountCents: 6000, label: 'REMISE CB 1 - NB0002/2' },
				{ id: 3, date: '2027-02-12', amountCents: 123, label: 'PRLV EDF' }
			]
		);
		expect(gaps.filter((gap) => gap.method === 'CARD')).toEqual([
			{
				month: '2027-01',
				method: 'CARD',
				paymentsCents: 10000,
				bankCents: 9000,
				cumulativeCents: -1000
			},
			{ month: '2027-02', method: 'CARD', paymentsCents: 5000, bankCents: 6000, cumulativeCents: 0 }
		]);
		expect(gaps.filter((gap) => gap.method === 'CHEQUE')).toHaveLength(1);
	});

	it('ignores the bank remittances of the months before the first payment of the tool', () => {
		const gaps = monthlyGaps(
			[payment(1, '2027-03-10', 4000, 'CHEQUE')],
			[
				{ id: 1, date: '2026-11-05', amountCents: 2200000, label: 'REM DE 12 CHEQUE(S)' },
				{ id: 2, date: '2027-03-12', amountCents: 4000, label: 'REM DE 1 CHEQUE(S)' }
			]
		);
		expect(gaps).toEqual([
			{
				month: '2027-03',
				method: 'CHEQUE',
				paymentsCents: 4000,
				bankCents: 4000,
				cumulativeCents: 0
			}
		]);
	});
});

describe('overdue payments', () => {
	it('keeps unlinked payments older than the delay of their method', () => {
		const late = overduePayments(
			[
				payment(1, '2027-03-01', 100, 'CARD'),
				payment(2, '2027-03-10', 100, 'CARD'),
				payment(3, '2027-03-01', 100, 'CARD', true),
				payment(4, '2027-03-01', 100, 'CHEQUE'),
				payment(5, '2027-01-01', 100, 'CASH')
			],
			'2027-03-15'
		);
		expect(late.map((item) => item.id)).toEqual([1]);
	});
});

describe('duplicate invoices', () => {
	it('pairs an external and a local invoice for the same client, date and amount', () => {
		const pairs = duplicateInvoices(
			[
				invoice(1, 'École du Port', '2027-03-10', 140000),
				invoice(2, 'Autre', '2027-03-10', 140000)
			],
			[
				invoice(10, 'ecole du port', '2027-03-01', 140500),
				invoice(11, 'École du Port', '2027-09-01', 140000)
			]
		);
		expect(pairs.map((pair) => [pair.external.id, pair.local.id])).toEqual([[1, 10]]);
	});
});

describe('totals by mode', () => {
	it('lists every mode and counts what no bank line explains, only where the bank can hold it', () => {
		const totals = modeTotals(
			[
				payment(1, '2027-03-01', 1000, 'CARD', true),
				payment(2, '2027-03-02', 500, 'CARD'),
				payment(3, '2027-03-03', 300, 'CASH'),
				payment(4, '2027-04-03', 700, 'HOLIDAY_VOUCHER'),
				payment(5, '2026-12-03', 900, 'CHEQUE')
			],
			'2027'
		);
		expect(totals.map((total) => total.method)).toEqual(['CARD', 'HOLIDAY_VOUCHER', 'CASH']);
		expect(totals[0]).toMatchObject({
			count: 2,
			paymentsCents: 1500,
			missingCount: 1,
			missingCents: 500
		});
		expect(totals[2]).toMatchObject({ traceable: false, missingCents: 0 });
	});

	it('sums what was set aside for one year', () => {
		expect(
			setAside(
				[
					{ date: '2027-01-01', amountCents: 100 },
					{ date: '2026-12-31', amountCents: 900 }
				],
				'2027'
			)
		).toEqual({ count: 1, cents: 100 });
	});
});
