import { describe, expect, it } from 'vitest';
import { groupRevenue, monthlyByType, type RevenueRow } from '#lib/domain/revenue';

const row = (date: string, productType: string, amountCents: number): RevenueRow => ({
	date,
	reference: 'R',
	designation: productType,
	productType,
	accountCode: '706',
	amountCents
});
const rows = [
	row('2027-01-10', 'stage', 16000),
	row('2027-01-20', 'cotisation', 1500),
	row('2027-02-02', 'stage', 17000),
	row('2027-02-03', 'stage', -2000)
];

describe('revenue', () => {
	it('groups by key, biggest first', () => {
		expect(groupRevenue(rows, (item) => item.productType)).toEqual([
			{ key: 'stage', totalCents: 31000, count: 3 },
			{ key: 'cotisation', totalCents: 1500, count: 1 }
		]);
	});

	it('builds a month by type matrix with totals', () => {
		const matrix = monthlyByType(rows);
		expect(matrix.months).toEqual(['2027-01', '2027-02']);
		expect(matrix.types).toEqual(['stage', 'cotisation']);
		expect(matrix.cells.get('2027-02|stage')).toBe(15000);
		expect(matrix.monthTotals.get('2027-01')).toBe(17500);
	});
});
