import { describe, expect, it } from 'vitest';
import {
	accruedInterest,
	buildSchedule,
	drawnCapital,
	loanOutlook,
	monthlyPayment,
	nextInstalment,
	remainingCapital
} from '#lib/domain/loans';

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

describe('computed schedule', () => {
	const terms = {
		principalCents: 1_200_000,
		rateHundredths: 300,
		durationMonths: 12,
		firstDueDate: '2027-01-31'
	};

	it('repays the whole loan in equal payments, on the same day or the last of the month', () => {
		const rows = buildSchedule(terms, []);
		expect(rows.map((row) => row.dueDate).slice(0, 3)).toEqual([
			'2027-01-31',
			'2027-02-28',
			'2027-03-31'
		]);
		expect(rows).toHaveLength(12);
		expect(rows.reduce((sum, row) => sum + row.principalCents, 0)).toBe(1_200_000);
		expect(monthlyPayment(terms)).toBe(101_632);
		expect(rows[0]).toMatchObject({ principalCents: 98_632, interestCents: 3000 });
	});

	it('charges interest on what has been paid out only', () => {
		const rows = buildSchedule(terms, [{ date: '2027-01-01', amountCents: 600_000 }]);
		expect(rows[0]).toMatchObject({ principalCents: 98_632, interestCents: 1500 });
		expect(rows.reduce((sum, row) => sum + row.principalCents, 0)).toBe(600_000);
		expect(
			drawnCapital(1_200_000, [{ date: '2027-01-01', amountCents: 600_000 }], '2026-12-31')
		).toBe(0);
	});

	it('goes on from the instalments already recorded', () => {
		const recorded = [{ dueDate: '2027-01-31', principalCents: 100_000, interestCents: 3000 }];
		const rows = buildSchedule(terms, [], recorded);
		expect(rows[0]?.dueDate).toBe('2027-02-28');
		expect(rows.reduce((sum, row) => sum + row.principalCents, 0)).toBe(1_100_000);
	});

	it('spreads a loan without interest', () => {
		const rows = buildSchedule({ ...terms, rateHundredths: 0 }, []);
		expect(rows.every((row) => row.principalCents === 100_000 && !row.interestCents)).toBe(true);
	});
});

describe('outlook of the loans', () => {
	it('adds up the years to come and what is still owed', () => {
		const loan = {
			principalCents: 100_000,
			drawdowns: [],
			instalments: schedule
		};
		const report = loanOutlook([loan], '2026-12-01', 2);
		expect(report.owedCents).toBe(100_000);
		expect(report.years).toEqual([
			{ year: 2026, capitalCents: 5000, interestCents: 500, owedAtEndCents: 95_000 },
			{ year: 2027, capitalCents: 5000, interestCents: 400, owedAtEndCents: 90_000 }
		]);
	});
});
