import { describe, expect, it } from 'vitest';
import { grantEnd, grantLines, grantRelease } from '#lib/domain/grants';

const grant = { amountCents: 100000, startDate: '2026-07-01', years: 5 };

describe('grantRelease', () => {
	it('ends the day before the anniversary', () => {
		expect(grantEnd(grant)).toBe('2031-06-30');
	});

	it('releases by day within the year', () => {
		expect(grantRelease(grant, '2026-01-01', '2026-12-31')).toBe(10082);
		expect(grantRelease(grant, '2027-01-01', '2027-12-31')).toBe(19972);
	});

	it('releases nothing outside the period and everything in total', () => {
		expect(grantRelease(grant, '2025-01-01', '2025-12-31')).toBe(0);
		expect(grantRelease(grant, '2032-01-01', '2032-12-31')).toBe(0);
		expect(grantRelease(grant, '2026-01-01', '2031-12-31')).toBe(100000);
	});

	it('debits 139 and credits 747', () => {
		expect(grantLines(500).map((l) => [l.accountCode, l.debitCents, l.creditCents])).toEqual([
			['139', 500, 0],
			['747', 0, 500]
		]);
		expect(grantLines(0)).toEqual([]);
	});
});
