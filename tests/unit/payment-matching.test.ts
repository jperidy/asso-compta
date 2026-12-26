import { describe, expect, it } from 'vitest';
import {
	bookedTwice,
	classifyCredit,
	commissionKey,
	findClusters,
	looksLikeCommission,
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
	it('only proposes a payment of the whole year when the usual delay finds nothing', () => {
		const { auto, ambiguous } = matchCredits(
			[credit(5, '2026-12-03', 4200, 'REMISE CB 1 - NB0001/2')],
			[payment(1, '2026-03-01', 4200)],
			true
		);
		expect(auto).toEqual([]);
		expect(ambiguous).toEqual([{ creditId: 5, reason: 'old', options: [[1]] }]);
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
	it('takes the closest payments, even when the stated number of payments is wrong', () => {
		const { auto } = matchCredits(
			[credit(5, '2026-11-10', 1500, 'REMISE CB 1 - NB0005/2')],
			[
				payment(1, '2026-11-01', 500),
				payment(2, '2026-11-02', 500),
				payment(3, '2026-11-03', 500),
				payment(4, '2026-11-04', 500)
			],
			true
		);
		expect(auto).toHaveLength(1);
		expect([...auto[0]!.paymentIds].sort()).toEqual([2, 3, 4]);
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
				payment(3, '2027-05-10', 500)
			]
		);
		expect(auto).toEqual([]);
		expect(unmatched).toEqual([10]);
	});

	it('proposes a card payment keyed in up to a month after the remittance, only when nothing else fits', () => {
		const { auto, ambiguous } = matchCredits(
			[credit(10, '2027-03-02', 500, 'REMISE CB 1 - NB0001/1')],
			[payment(1, '2027-03-10', 500)]
		);
		expect(auto).toEqual([]);
		expect(ambiguous).toEqual([{ creditId: 10, reason: 'late', options: [[1]] }]);
		const usual = matchCredits(
			[credit(10, '2027-03-02', 500, 'REMISE CB 1 - NB0001/1')],
			[payment(1, '2027-03-10', 500), payment(2, '2027-03-01', 500)]
		);
		expect(usual.auto).toEqual([{ creditId: 10, paymentIds: [2] }]);
	});

	it('keeps the payments of a channel on the merchant contract that carries that channel', () => {
		const remittance = (id: number, contract: string, date: string, amount: number) =>
			credit(id, date, amount, `REMISE CB ${contract} - NB0001/${id}`);
		const sale = (id: number, date: string, amount: number, channel: string) => ({
			...payment(id, date, amount),
			channel
		});
		const credits = [
			...[1, 2, 3, 4, 5].map((n) => remittance(n, '1111111111', `2027-04-0${n}`, 1000 + n)),
			...[6, 7, 8, 9, 10].map((n) =>
				remittance(n, '2222222222', `2027-04-${n === 10 ? 10 : '0' + n}`, 2000 + n)
			),
			remittance(20, '1111111111', '2027-05-10', 700),
			remittance(21, '2222222222', '2027-05-10', 700)
		];
		const payments = [
			...[1, 2, 3, 4, 5].map((n) => sale(n, `2027-04-0${n}`, 1000 + n, 'En ligne')),
			...[6, 7, 8, 9, 10].map((n) =>
				sale(n, `2027-04-${n === 10 ? 10 : '0' + n}`, 2000 + n, 'Au comptoir')
			),
			sale(30, '2027-05-09', 700, 'En ligne')
		];
		const { auto, unmatched } = matchCredits(credits, payments);
		expect(auto.find((item) => item.creditId === 20)?.paymentIds).toEqual([30]);
		expect(unmatched).toEqual([21]);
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
		expect(auto).toEqual([{ creditId: 10, paymentIds: [3, 2] }]);
	});

	it('links a remittance stating more transactions than payments: one payment settled with two cards', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-10', 9000, 'REMISE CB 1 - NB0003/1')],
			[payment(1, '2027-03-08', 6000), payment(2, '2027-03-09', 3000)]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [1, 2] }]);
	});

	it('never gives a remittance more payments than the transactions it states', () => {
		const { auto, unmatched } = matchCredits(
			[credit(10, '2027-03-10', 6000, 'REMISE CB 1 - NB0001/1')],
			[
				payment(1, '2027-03-08', 2000),
				payment(2, '2027-03-09', 2000),
				payment(3, '2027-03-09', 2000)
			]
		);
		expect(auto).toEqual([]);
		expect(unmatched).toEqual([10]);
	});

	it('prefers the exact number of payments to a split when both fit', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-10', 6000, 'REMISE CB 1 - NB0002/1')],
			[
				payment(1, '2027-03-08', 4000),
				payment(2, '2027-03-08', 2000),
				payment(3, '2027-03-09', 6000)
			],
			true
		);
		expect(auto).toHaveLength(1);
		expect([...auto[0]!.paymentIds].sort()).toEqual([1, 2]);
	});

	it('matches payments taken at the counter and imported ones in the same remittance', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-10', 5000, 'REMISE CB 1 - NB0002/1')],
			[payment(1, '2027-03-08', 3000), payment(-7, '2027-03-09', 2000)]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [1, -7] }]);
	});
});

describe('transfers booked twice', () => {
	const named = (id: number, date: string, cents: number, customer: string) => ({
		...payment(id, date, cents, 'TRANSFER'),
		customer
	});
	const booked = (id: number, date: string, cents: number, label: string) => ({
		...credit(id, date, cents, label),
		reference: 'X1',
		posted: true
	});

	it('pairs a booked transfer with the payment of the same amount, name and nearby date', () => {
		const pairs = bookedTwice(
			[booked(1, '2027-10-30', 8000, 'VIR INST MR OU ME LE BIHAN PAUL DON AU CENTRE')],
			[
				named(7, '2027-10-30', 8000, 'LE BIHAN PAUL'),
				named(8, '2027-10-30', 8000, 'Autre Personne')
			]
		);
		expect(pairs.map((pair) => [pair.credit.id, pair.payment.id])).toEqual([[1, 7]]);
	});

	it('proposes nothing from an amount alone, nor when the name does not appear', () => {
		expect(
			bookedTwice(
				[booked(1, '2027-10-30', 8000, 'VIR SGC MORLAIX')],
				[named(7, '2027-10-30', 8000, 'LE BIHAN PAUL')]
			)
		).toEqual([]);
	});
});

describe('remittances that only add up together', () => {
	const pending = (
		id: number,
		date: string,
		amount: number,
		count: number,
		contract = '11111'
	) => ({
		credit: credit(id, date, amount, `REMISE CB ${contract} - NB000${count}/${id}`),
		remittance: classifyCredit(`REMISE CB ${contract} - NB000${count}/${id}`)!
	});
	const april = [pending(10, '2027-04-24', 11000, 2), pending(11, '2027-04-24', 6400, 1, '22222')];

	it('finds the payment paid in two transactions over two remittances, and how it was split', () => {
		const { auto, clusters } = matchCredits(
			[
				credit(10, '2027-04-24', 11000, 'REMISE CB 11111 - NB0002/1'),
				credit(11, '2027-04-24', 6400, 'REMISE CB 22222 - NB0001/2')
			],
			[payment(1, '2027-04-23', 8700), payment(2, '2027-04-23', 8700)]
		);
		expect(auto).toEqual([]);
		expect(clusters).toEqual([
			{
				creditIds: [10, 11],
				paymentIds: [1, 2],
				split: { paymentId: 1, firstCents: 2300, secondCents: 6400 },
				late: false
			}
		]);
	});

	it('needs exactly one payment fewer than the transactions stated', () => {
		const bigger = [pending(10, '2027-04-24', 11000, 3), pending(11, '2027-04-24', 6400, 1)];
		expect(
			findClusters(bigger, [payment(1, '2027-04-23', 8700), payment(2, '2027-04-23', 8700)], null)
		).toEqual([]);
	});

	it('proposes nothing when two splits explain the totals', () => {
		expect(
			findClusters(
				[pending(10, '2027-04-24', 11000, 2), pending(11, '2027-04-24', 9000, 2)],
				[
					payment(1, '2027-04-23', 8000),
					payment(2, '2027-04-23', 7000),
					payment(3, '2027-04-23', 5000)
				],
				null
			)
		).toEqual([]);
	});

	it('keeps each payment near the remittance it is in, and remittances close to each other', () => {
		expect(
			findClusters(april, [payment(1, '2027-06-10', 8700), payment(2, '2027-06-10', 8700)], null)
		).toEqual([]);
		expect(
			findClusters(
				[pending(10, '2027-04-20', 11000, 2), pending(11, '2027-04-24', 6400, 1)],
				[payment(1, '2027-04-19', 8700), payment(2, '2027-04-19', 8700)],
				null
			)
		).toEqual([]);
	});

	it('reads payments keyed in up to a month after the remittances when the usual delay finds nothing', () => {
		const [cluster] = findClusters(
			april,
			[payment(1, '2027-05-20', 8700), payment(2, '2027-05-20', 8700)],
			null
		);
		expect(cluster).toMatchObject({ creditIds: [10, 11], late: true });
		expect(
			findClusters(
				april,
				[payment(1, '2027-05-20', 8700), payment(2, '2027-05-20', 8700)],
				null,
				false
			)
		).toEqual([]);
	});

	it('leaves payments that already make one of the totals', () => {
		expect(
			findClusters(
				[pending(10, '2027-04-24', 8000, 2), pending(11, '2027-04-24', 3000, 1)],
				[payment(1, '2027-04-23', 5000), payment(2, '2027-04-23', 6000)],
				null
			)
		).toEqual([]);
	});

	it('does not join remittances of two channels', () => {
		const affinity = new Map([
			['11111', 'En ligne'],
			['22222', 'Au comptoir']
		]);
		expect(
			findClusters(
				april,
				[payment(1, '2027-04-23', 8700), payment(2, '2027-04-23', 8700)],
				affinity
			)
		).toEqual([]);
		expect(
			findClusters(april, [payment(1, '2027-04-23', 8700), payment(2, '2027-04-23', 8700)], null)
		).toHaveLength(1);
	});
});

describe('the likeliest group', () => {
	it('prefers the payments of the working day before, a Friday for a Monday remittance', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-08', 3000, 'REMISE CB 1 - NB0001/1')],
			[payment(1, '2027-03-02', 3000), payment(2, '2027-03-05', 3000)],
			true
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [2] }]);
	});

	it('prefers the group of one day to a group spread over several', () => {
		const { auto } = matchCredits(
			[credit(10, '2027-03-12', 3000, 'REMISE CB 1 - NB0002/1')],
			[
				payment(1, '2027-03-05', 1000),
				payment(2, '2027-03-09', 2000),
				payment(3, '2027-03-09', 1000),
				payment(4, '2027-03-05', 2000)
			],
			true
		);
		expect([...auto[0]!.paymentIds].sort()).toEqual([2, 3]);
	});
});

it('gives the same links whatever order the bank lines come in', () => {
	const credits = [
		credit(10, '2027-03-10', 3000, 'REMISE CB 1 - NB0001/1'),
		credit(11, '2027-03-10', 3000, 'REMISE CB 1 - NB0001/2'),
		credit(12, '2027-03-10', 5000, 'REMISE CB 1 - NB0002/3')
	];
	const payments = [
		payment(1, '2027-03-09', 3000),
		payment(2, '2027-03-09', 3000),
		payment(3, '2027-03-09', 2000),
		payment(4, '2027-03-05', 3000)
	];
	const sorted = (matching: ReturnType<typeof matchCredits>) =>
		[...matching.auto].sort((a, b) => a.creditId - b.creditId);
	expect(sorted(matchCredits([...credits].reverse(), payments, true))).toEqual(
		sorted(matchCredits(credits, payments, true))
	);
});

describe('remittances a few euros off', () => {
	it('proposes the group that misses by less than the tolerance, with its gap, and links nothing', () => {
		const { auto, nearMisses } = matchCredits(
			[credit(10, '2027-09-14', 92400, 'REMISE CB 11111 - NB0003/1')],
			[
				payment(1, '2027-09-12', 37700),
				payment(2, '2027-09-12', 36250),
				payment(3, '2027-09-12', 18500)
			]
		);
		expect(auto).toEqual([]);
		expect(nearMisses).toEqual([
			{ creditId: 10, late: false, options: [{ paymentIds: [1, 2, 3], gapCents: -50 }] }
		]);
	});

	it('keeps the stated number of transactions, the usual delay and the tolerance', () => {
		const line = [credit(10, '2027-09-14', 92400, 'REMISE CB 11111 - NB0002/1')];
		const three = [
			payment(1, '2027-09-12', 37700),
			payment(2, '2027-09-12', 36250),
			payment(3, '2027-09-12', 18500)
		];
		expect(matchCredits(line, three).nearMisses).toEqual([]);
		expect(
			matchCredits(line, [payment(1, '2027-08-01', 46000), payment(2, '2027-08-01', 46350)])
				.nearMisses
		).toEqual([]);
		expect(
			matchCredits(line, [payment(1, '2027-09-13', 46000), payment(2, '2027-09-13', 46200)])
				.nearMisses
		).toEqual([]);
		expect(
			matchCredits(
				line,
				[payment(1, '2027-09-13', 46000), payment(2, '2027-09-13', 46200)],
				true,
				300
			).nearMisses[0]!.options
		).toEqual([{ paymentIds: [2, 1], gapCents: 200 }]);
	});

	it('leaves alone a remittance that an exact group explains, and the payments others claim', () => {
		const { auto, nearMisses } = matchCredits(
			[
				credit(10, '2027-09-14', 10000, 'REMISE CB 11111 - NB0001/1'),
				credit(11, '2027-09-14', 5000, 'REMISE CB 11111 - NB0001/2')
			],
			[payment(1, '2027-09-13', 10000), payment(2, '2027-09-13', 10050)]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [1] }]);
		expect(nearMisses).toEqual([]);
	});

	it('puts the smallest gap first', () => {
		const { nearMisses } = matchCredits(
			[credit(10, '2027-09-14', 10000, 'REMISE CB 11111 - NB0001/1')],
			[payment(1, '2027-09-13', 10080), payment(2, '2027-09-13', 9970)]
		);
		expect(nearMisses[0]!.options.map((option) => option.gapCents)).toEqual([30, -80]);
	});
});

describe('remittances a few euros off, keyed in late', () => {
	const line = [credit(10, '2027-09-14', 92400, 'REMISE CB 11111 - NB0003/1')];

	it('proposes payments of one day keyed in after the remittance when the usual delay finds nothing', () => {
		const { nearMisses } = matchCredits(line, [
			payment(1, '2027-09-20', 37700),
			payment(2, '2027-09-20', 36250),
			payment(3, '2027-09-20', 18500)
		]);
		expect(nearMisses).toEqual([
			{ creditId: 10, late: true, options: [{ paymentIds: [1, 2, 3], gapCents: -50 }] }
		]);
	});

	it('leaves a late group spread over several days, and payments beyond a month', () => {
		expect(
			matchCredits(line, [
				payment(1, '2027-09-20', 37700),
				payment(2, '2027-09-21', 36250),
				payment(3, '2027-09-20', 18500)
			]).nearMisses
		).toEqual([]);
		expect(
			matchCredits(line, [
				payment(1, '2027-10-20', 37700),
				payment(2, '2027-10-20', 36250),
				payment(3, '2027-10-20', 18500)
			]).nearMisses
		).toEqual([]);
	});

	it('prefers the usual delay to a late group', () => {
		const { nearMisses } = matchCredits(
			[credit(10, '2027-09-14', 10000, 'REMISE CB 11111 - NB0001/1')],
			[payment(1, '2027-09-13', 9950), payment(2, '2027-09-20', 10010)]
		);
		expect(nearMisses).toEqual([
			{ creditId: 10, late: false, options: [{ paymentIds: [1], gapCents: 50 }] }
		]);
	});
});

describe('the bank calendar', () => {
	it('skips public holidays: after Easter Monday, the takings of the weekend are the day before', () => {
		const { auto } = matchCredits(
			[credit(10, '2026-04-07', 10000, 'REMISE CB 11111 - NB0001/1')],
			[payment(1, '2026-04-04', 10000), payment(2, '2026-04-01', 10000)]
		);
		expect(auto).toEqual([{ creditId: 10, paymentIds: [1] }]);
	});

	it('proposes a cheque keyed in after its deposit, up to a fortnight', () => {
		const deposit = [credit(10, '2027-03-10', 15000, 'REM DE 2 CHEQUE(S) 1.0')];
		const { auto, ambiguous } = matchCredits(deposit, [
			payment(1, '2027-03-01', 5000, 'CHEQUE'),
			payment(2, '2027-03-18', 10000, 'CHEQUE')
		]);
		expect(auto).toEqual([]);
		expect(ambiguous).toEqual([{ creditId: 10, reason: 'late', options: [[2, 1]] }]);
		expect(
			matchCredits(deposit, [
				payment(1, '2027-03-01', 5000, 'CHEQUE'),
				payment(2, '2027-03-30', 10000, 'CHEQUE')
			]).ambiguous
		).toEqual([]);
	});
});

describe('card commissions', () => {
	it('reads the reference a remittance and its commission share', () => {
		expect(commissionKey('REMISE CB 5555512345 - NB0003/182587 9.0')).toBe(
			'5555512345 - NB0003/182587'
		);
		expect(commissionKey('REM DE 2 CHEQUE(S)')).toBeNull();
	});

	it('tells a shortfall the size of a commission', () => {
		expect(looksLikeCommission(-50, 10000)).toBe(true);
		expect(looksLikeCommission(-50, 92400)).toBe(false);
		expect(looksLikeCommission(50, 10000)).toBe(false);
	});
});

describe('proposals read together', () => {
	it('offers each remittance only what leaves the others a group', () => {
		const { ambiguous } = matchCredits(
			[
				credit(10, '2027-05-10', 12000, 'REMISE CB 11111 - NB0002/1'),
				credit(11, '2027-05-11', 8000, 'REMISE CB 11111 - NB0001/2')
			],
			[
				payment(1, '2027-04-10', 7000),
				payment(2, '2027-04-10', 5000),
				payment(3, '2027-04-10', 8000),
				payment(4, '2027-04-10', 4000)
			]
		);
		expect(ambiguous).toEqual([
			{ creditId: 10, reason: 'old', options: [[1, 2]], joint: { together: [10, 11], rivals: [] } },
			{ creditId: 11, reason: 'old', options: [[3]], joint: { together: [10, 11], rivals: [] } }
		]);
	});

	it('says when two remittances are offered the same payment', () => {
		const { ambiguous } = matchCredits(
			[
				credit(10, '2027-05-10', 7000, 'REMISE CB 11111 - NB0001/1'),
				credit(11, '2027-05-20', 7000, 'REMISE CB 11111 - NB0001/2')
			],
			[payment(1, '2027-04-10', 7000)]
		);
		expect(ambiguous.map(({ creditId, options, joint }) => ({ creditId, options, joint }))).toEqual(
			[
				{ creditId: 10, options: [[1]], joint: { together: [], rivals: [11] } },
				{ creditId: 11, options: [[1]], joint: { together: [], rivals: [10] } }
			]
		);
	});
});

describe('channels with nothing learned', () => {
	it('keeps payments of one amount interchangeable whatever their channel', () => {
		const { auto, ambiguous } = matchCredits(
			[credit(10, '2027-06-02', 10000, 'REMISE CB 11111 - NB0002/1')],
			[
				{ ...payment(1, '2027-06-01', 5000), channel: 'En ligne' },
				{ ...payment(2, '2027-06-01', 5000), channel: 'Au comptoir' },
				{ ...payment(3, '2027-06-01', 5000), channel: 'Au comptoir' }
			]
		);
		expect(ambiguous).toEqual([]);
		expect(auto).toHaveLength(1);
		expect(auto[0]!.paymentIds).toHaveLength(2);
	});
});
