import { describe, expect, it } from 'vitest';
import { cutoffProposals, shareAfter, type CutoffLine } from '#lib/domain/cutoff';

const line = (overrides: Partial<CutoffLine>): CutoffLine => ({
	documentId: 1,
	lineId: 1,
	reference: 'C1',
	customer: 'Alice',
	designation: 'Stage',
	productType: 'stage',
	accountCode: '706',
	netCents: 16000,
	serviceStart: '',
	serviceEnd: '',
	paidBasisPoints: 10000,
	...overrides
});

describe('share of a service after the year end', () => {
	it('is all, none, or the part of the days that follow the end', () => {
		expect(shareAfter('2028-02-01', '2028-02-05', '2027-12-31')).toBe(10000);
		expect(shareAfter('2027-07-01', '2027-07-05', '2027-12-31')).toBe(0);
		expect(shareAfter('', '', '2027-12-31')).toBe(10000);
		expect(shareAfter('2027-12-29', '2028-01-03', '2027-12-31')).toBe(5000);
	});
});

describe('cut-off proposals', () => {
	const yearEnd = '2027-12-31';

	it('carries what is paid for a service that starts next year', () => {
		const { prepaid, notPaidYet } = cutoffProposals(
			[
				line({ lineId: 1, serviceStart: '2028-02-01', serviceEnd: '2028-02-05' }),
				line({
					lineId: 2,
					serviceStart: '2028-03-01',
					serviceEnd: '2028-03-05',
					paidBasisPoints: 5000
				}),
				line({
					lineId: 3,
					serviceStart: '2028-04-01',
					serviceEnd: '2028-04-05',
					paidBasisPoints: 0
				}),
				line({ lineId: 4, serviceStart: '2027-07-01', serviceEnd: '2027-07-05' })
			],
			yearEnd
		);
		expect(prepaid.map((item) => [item.key, item.amountCents])).toEqual([
			['prepaid:1', 16000],
			['prepaid:2', 8000]
		]);
		expect(notPaidYet).toBe(1);
	});

	it('splits a service that spans the year end', () => {
		const { prepaid } = cutoffProposals(
			[line({ serviceStart: '2027-12-29', serviceEnd: '2028-01-03', netCents: 6000 })],
			yearEnd
		);
		expect(prepaid[0]!.amountCents).toBe(3000);
	});

	it('offers paid gift vouchers apart, and nothing for an ordinary sale', () => {
		const { prepaid, vouchers } = cutoffProposals(
			[
				line({
					lineId: 5,
					productType: 'bon_cadeau',
					designation: 'Bon cadeau 50 €',
					netCents: 5000
				}),
				line({ lineId: 6, productType: 'cotisation', designation: 'Carte membre' })
			],
			yearEnd
		);
		expect(prepaid).toEqual([]);
		expect(vouchers.map((item) => [item.key, item.amountCents])).toEqual([['voucher:5', 5000]]);
	});
});
