import { describe, expect, it } from 'vitest';
import { accruedInterest, nextInstalment, remainingCapital } from '#lib/domain/loans';

const schedule = [
	{ dueDate: '2026-12-15', principalCents: 5000, interestCents: 500 },
	{ dueDate: '2027-01-15', principalCents: 5000, interestCents: 400 }
];

describe('loans', () => {
	it('subtracts the capital of the instalments already due', () => {
		expect(remainingCapital(100000, schedule, '2026-12-14')).toBe(100000);
		expect(remainingCapital(100000, schedule, '2026-12-15')).toBe(95000);
		expect(remainingCapital(100000, schedule, '2027-02-01')).toBe(90000);
	});

	it('shares the next instalment interest over the days elapsed', () => {
		expect(accruedInterest(schedule, '2025-01-01', '2026-12-31')).toBe(206);
	});

	it('counts from the start date before the first instalment', () => {
		expect(accruedInterest(schedule, '2026-11-15', '2026-12-01')).toBe(Math.round((500 * 16) / 30));
	});

	it('accrues nothing once the loan is repaid or on the due day', () => {
		expect(accruedInterest(schedule, '2025-01-01', '2027-02-01')).toBe(0);
		expect(accruedInterest(schedule, '2026-12-15', '2026-12-15')).toBe(0);
	});

	it('finds the next instalment', () => {
		expect(nextInstalment(schedule, '2026-12-20')?.dueDate).toBe('2027-01-15');
		expect(nextInstalment(schedule, '2027-01-15')).toBeUndefined();
	});
});
