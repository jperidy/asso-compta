import { describe, expect, it } from 'vitest';
import { forecast, investmentPlan, sameDayLastYear } from '#lib/domain/budget';
import { readStarter, starterKind } from '#lib/domain/starter';
import { ebeBridge, incomeStatement, type Role } from '#lib/domain/statement';
import { starterCsv } from '../fixtures/starter';

const amounts = {
	previousCents: -1000,
	previousToDateCents: -400,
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

	it('explains the change of the EBE, biggest first', () => {
		expect(ebeBridge(rows).map((s) => [s.role, s.deltaCents])).toEqual([
			['REVENUE', 200],
			['DIRECT_COST', -100]
		]);
	});
});

describe('budget', () => {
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
