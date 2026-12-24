import { describe, expect, it } from 'vitest';
import {
	classifyCredit,
	matchCredits,
	subsetsWithSum,
	type BankCredit,
	type OpenPayment
} from '#lib/domain/payment-matching';

const payment = (
	id: number,
	date: string,
	amountCents: number,
	method: OpenPayment['method'] = 'CARD'
): OpenPayment => ({
	id,
	date,
	amountCents,
	method,
	invoiceRef: ''
});
const credit = (id: number, date: string, amountCents: number, label: string): BankCredit => ({
	id,
	date,
	amountCents,
	label
});

describe('cheques paid in late', () => {
	it('links a remittance of three cheques held for seven weeks', () => {
		const cheques = [
			payment(1, '2026-10-15', 15900, 'CHEQUE'),
			payment(2, '2026-10-31', 10000, 'CHEQUE'),
			payment(3, '2026-11-05', 25500, 'CHEQUE')
		];
		const { auto } = matchCredits([credit(9, '2026-12-03', 51400, 'REM DE 3 CHEQUE(S)')], cheques);
		expect(auto).toHaveLength(1);
		expect([...auto[0]!.paymentIds].sort()).toEqual([1, 2, 3]);
	});
});

describe('payments taken long before the bank line', () => {
	it('falls back on the whole year when the usual delay finds nothing', () => {
		const { auto } = matchCredits(
			[credit(5, '2026-12-03', 4200, 'REMISE CB 1 - NB0001/2')],
			[payment(1, '2026-03-01', 4200)]
		);
		expect(auto).toEqual([{ creditId: 5, paymentIds: [1] }]);
	});

	it('does not let the fallback take what a nearer credit needs', () => {
		const { auto } = matchCredits(
			[
				credit(5, '2026-12-03', 4200, 'REMISE CB 1 - NB0001/2'),
				credit(6, '2026-12-20', 4200, 'REMISE CB 1 - NB0001/3')
			],
			[payment(1, '2026-12-19', 4200)]
		);
		expect(auto).toEqual([{ creditId: 6, paymentIds: [1] }]);
	});
});

describe('oldest first', () => {
	it('takes the oldest payments, even when the stated number of payments is wrong', () => {
		const { auto } = matchCredits(
			[credit(5, '2026-12-03', 1500, 'REMISE CB 1 - NB0005/2')],
			[
				payment(1, '2026-11-01', 500),
				payment(2, '2026-11-02', 500),
				payment(3, '2026-11-03', 500),
				payment(4, '2026-11-04', 500)
			],
			true
		);
		expect(auto).toHaveLength(1);
		expect([...auto[0]!.paymentIds].sort()).toEqual([1, 2, 3]);
	});
});

describe('classifying bank credits', () => {
	it('reads the number of payments a remittance states', () => {
		expect(classifyCredit('REMISE CB 5673124015 - NB0003/062791')).toMatchObject({
			method: 'CARD',
			count: 3
		});
		expect(classifyCredit('REM DE 11 CHEQUE(S)')).toMatchObject({ method: 'CHEQUE', count: 11 });
		expect(classifyCredit('REMISE CB 5673124015 714821.0')).toMatchObject({
			method: 'CARD',
			count: null
		});
		expect(classifyCredit('VIR SGC MORLAIX FACTURE')).toMatchObject({ method: 'TRANSFER' });
		expect(classifyCredit('PRLV EDF')).toBeNull();
	});
});

describe('subsets', () => {
	it('finds every group of a size that adds up', () => {
		expect(subsetsWithSum([500, 1000, 500, 2000], 2, 1500).map((group) => group.sort())).toEqual(
			[
				[1, 0],
				[1, 2]
			].map((group) => group.sort())
		);
		expect(subsetsWithSum([500, 1000], 2, 999)).toEqual([]);
	});
});

describe('matching payments to the bank', () => {
	it('links each group that can only be one set of payments', () => {
		const payments = [
			payment(1, '2027-03-01', 1000),
			payment(2, '2027-03-01', 500),
			payment(3, '2027-03-01', 500),
			payment(4, '2027-03-02', 300)
		];
		const { auto, ambiguous, unmatched } = matchCredits(
			[
				credit(10, '2027-03-03', 1300, 'REMISE CB 1 - NB0002/1'),
				credit(11, '2027-03-02', 1000, 'REMISE CB 1 - NB0002/2')
			],
			payments
		);
		expect(ambiguous).toEqual([]);
		expect(unmatched).toEqual([]);
		expect(auto).toHaveLength(2);
		const used = auto.flatMap((item) => item.paymentIds);
		expect(new Set(used).size).toBe(used.length);
	});

	it('keeps ambiguous groups for a person and reports what cannot match', () => {
		const payments = [
			payment(1, '2027-03-01', 400),
			payment(2, '2027-03-01', 200),
			payment(3, '2027-03-01', 300),
			payment(4, '2027-03-01', 300)
		];
		const { auto, ambiguous, unmatched } = matchCredits(
			[
				credit(10, '2027-03-02', 600, 'REMISE CB 1 - NB0002/1'),
				credit(11, '2027-03-02', 777, 'REMISE CB 1 - NB0001/2')
			],
			payments
		);
		expect(auto).toEqual([]);
		expect(ambiguous[0]!.options.map((option) => option.sort())).toEqual([
			[1, 2],
			[3, 4]
		]);
		expect(unmatched).toEqual([11]);
	});

	it('treats payments of the same amount as interchangeable, oldest first', () => {
		const { auto, ambiguous } = matchCredits(
			[
				credit(10, '2027-03-02', 500, 'REMISE CB 1 - NB0001/1'),
				credit(11, '2027-03-03', 500, 'REMISE CB 1 - NB0001/2')
			],
			[payment(2, '2027-03-02', 500), payment(1, '2027-03-01', 500)]
		);
		expect(ambiguous).toEqual([]);
		expect(auto).toEqual([
			{ creditId: 10, paymentIds: [1] },
			{ creditId: 11, paymentIds: [2] }
		]);
	});

	it('does not mix methods and ignores payments after the bank line or over a year before', () => {
		const { auto, unmatched } = matchCredits(
			[credit(10, '2027-03-02', 500, 'REMISE CB 1 - NB0001/1')],
			[
				payment(1, '2027-03-01', 500, 'CHEQUE'),
				payment(2, '2026-01-01', 500),
				payment(3, '2027-03-10', 500)
			]
		);
		expect(auto).toEqual([]);
		expect(unmatched).toEqual([10]);
	});

	it('matches a transfer by the invoice it cites, then by amount', () => {
		const cited: OpenPayment = {
			...payment(1, '2027-03-01', 40000, 'TRANSFER'),
			invoiceRef: 'F-2027-000896'
		};
		const same: OpenPayment = payment(2, '2027-03-01', 40000, 'TRANSFER');
		const { auto } = matchCredits(
			[credit(10, '2027-03-05', 40000, 'VIR SGC MORLAIX FACTURE NO F-2027-000896 DU 01/03')],
			[same, cited]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [1] }]);
	});

	it('never takes an identical payment from after the bank line when an earlier one is missing', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-10', 4000, 'REMISE CB 1 - NB0002/1')],
			[payment(1, '2027-03-08', 2000), payment(2, '2027-07-01', 2000)]
		);
		expect(auto).toEqual([]);
	});

	it('takes, among identical payments, only those inside the dates of the bank line', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-08-10', 4000, 'REMISE CB 1 - NB0002/1')],
			[
				payment(1, '2027-03-01', 2000),
				payment(2, '2027-08-05', 2000),
				payment(3, '2027-08-06', 2000),
				payment(4, '2027-11-01', 2000)
			]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [2, 3] }]);
	});
});
