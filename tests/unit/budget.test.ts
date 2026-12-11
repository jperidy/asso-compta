import { describe, expect, it } from 'vitest';
import {
	comparableYears,
	computedAmount,
	expectedRemainder,
	forecast,
	investmentPlan,
	sameDayLastYear
} from '#lib/domain/budget';
import { ebeSteps } from '#lib/domain/charts';
import { readStarter, starterKind } from '#lib/domain/starter';
import { incomeStatement, type Role } from '#lib/domain/statement';
import { starterCsv } from '../fixtures/starter';

const amounts = {
	remainderCents: -600,
	actualCents: -500,
	budgetCents: -900
};

describe('income statement', () => {
	const row = (role: Role, forecast: number, previous = 0) => ({
		role,
		previous,
		previousToDate: 0,
		budget: 0,
		toDate: 0,
		forecast,
		next: 0
	});
	const rows = [
		row('REVENUE', 1000, 800),
		row('DIRECT_COST', -200, -100),
		row('STAFF', -500, -500),
		row('DEPRECIATION', -300),
		row('GRANT_RELEASE', 50),
		row('INVESTMENT', -400),
		row('LOAN', 100)
	];

	it('computes the intermediate balances', () => {
		const { totals } = incomeStatement(rows);
		expect(totals.margin.forecast).toBe(800);
		expect(totals.ebe.forecast).toBe(300);
		expect(totals.net.forecast).toBe(50);
		expect(totals.selfFinancing.forecast).toBe(300);
		expect(totals.cash.forecast).toBe(0);
	});

	it('explains the change of the EBE from one year to the next', () => {
		const steps = ebeSteps(
			rows.map((r, id) => ({ ...r, id: id + 1 })),
			2027
		);
		expect(steps.map((s) => s.cents)).toEqual([200, 200, -100, 300]);
	});
});

describe('budget', () => {
	it('averages only the years the history covers', () => {
		expect(comparableYears(2027, '2021-01-05', 3)).toEqual([2026, 2025, 2024]);
		expect(comparableYears(2027, '2025-01-05', 3)).toEqual([2026, 2025]);
		expect(comparableYears(2027, '2026-06-01', 3)).toEqual([2026]);
	});

	it('forecasts a year according to the method of the line', () => {
		expect(forecast('REPLAY', amounts)).toBe(-1100);
		expect(forecast('BUDGET', amounts)).toBe(-900);
		expect(forecast('BUDGET', { ...amounts, budgetCents: null })).toBe(-500);
		expect(forecast('ACTUAL', amounts)).toBe(-500);
		expect(sameDayLastYear('2028-02-29')).toBe('2027-02-28');
	});

	it('adds up the approved purchases of each year', () => {
		const item = {
			isAsset: true,
			year: 2027,
			quantity: 2,
			unitPriceCents: 1000,
			depreciationYears: 4,
			approved: true
		};
		const [first, second] = investmentPlan(
			[item, { ...item, isAsset: false }, { ...item, approved: false }],
			2027
		);
		expect(first).toMatchObject({
			assetCents: 2000,
			expenseCents: 2000,
			rejectedCents: 2000,
			depreciationCents: 500
		});
		expect(second!.assetCents).toBe(0);
	});

	it('recognises each starter file by its columns', () => {
		for (const [kind, content] of Object.entries(starterCsv)) {
			expect(starterKind(content)).toBe(kind);
		}
		expect(() => starterKind('a;b\n')).toThrow('non reconnu');
		expect(() => readStarter(starterCsv.budgets.replace('1000,00', 'x'))).toThrow('Ligne 2');
		expect(() => readStarter(starterCsv.lines.replace('Chiffre d’affaires', 'x'))).toThrow('rôle');
	});
});

describe('what the rest of the year should bring', () => {
	const salary = (...dates: string[]) => dates.map((date) => ({ date, amountCents: -100000 }));

	it('does not jump when a past salary was paid a few days later', () => {
		const onTime = salary('2026-11-30', '2026-12-28');
		const late = salary('2026-12-05', '2026-12-28');
		const exact = (flows: typeof onTime) =>
			expectedRemainder(flows, '2027-12-04', [2026], 'previous');
		const smoothed = (flows: typeof onTime) => expectedRemainder(flows, '2027-12-04', [2026]);
		expect(exact(late) - exact(onTime)).toBe(-100000);
		expect(Math.abs(smoothed(late) - smoothed(onTime))).toBeLessThan(20000);
	});

	it('gives recent years more weight', () => {
		const flows = [
			{ date: '2026-07-01', amountCents: 1000 },
			{ date: '2025-07-01', amountCents: 2000 },
			{ date: '2024-07-01', amountCents: 3000 }
		];
		expect(expectedRemainder(flows, '2027-03-01', [2026, 2025, 2024])).toBe(1700);
	});

	it('expects nothing once the year is over', () => {
		expect(expectedRemainder(salary('2026-12-31'), '2027-12-31', [2026])).toBe(0);
	});
});

describe('computedAmount', () => {
	it('multiplies a quantity in hundredths by a price in cents', () => {
		expect(computedAmount(5000, 24000, 1)).toBe(1200000);
		expect(computedAmount(150, 1999, -1)).toBe(-2999);
		expect(computedAmount(0, 100, -1)).toBe(0);
	});
});
