import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseOfx } from '#lib/domain/ofx';
import { readStarter } from '#lib/domain/starter';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import * as budget from '#lib/server/services/budget';
import { importStarter } from '#lib/server/services/starter';
import { statement } from '../fixtures/ofx';
import { starterCsv } from '../fixtures/starter';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
const files = Object.values(starterCsv).map(readStarter);

beforeAll(async () => {
	context = await freshDatabase();
	await bank.importStatements(
		parseOfx(
			statement({
				balance: '1000.00',
				lines: [['N1', '20270310', '300.00', 'REMISE CB 1']]
			})
		)
	);
});
afterAll(() => context.dispose());

describe('starting from a spreadsheet', () => {
	it('adds older operations and only sorts those the statement already holds', async () => {
		const results = await importStarter(files);
		expect(results.join()).toContain('3 opération(s) d’historique');
		const all = await db().bankTransaction.findMany({ include: { budgetLine: true } });
		expect(all).toHaveLength(4);
		expect(all.find((l) => l.fitid === 'N1')?.budgetLine?.name).toBe('Ventes');
		expect(await bank.countOpen()).toBe(1);
		expect((await db().bankAccount.findFirstOrThrow()).knownSince).toBe('2026-02-01');
	});

	it('adds nothing the second time', async () => {
		const before = await db().bankTransaction.count();
		await importStarter(files);
		expect(await db().bankTransaction.count()).toBe(before);
		expect(await db().investmentItem.count()).toBe(1);
	});

	it('creates no accounting entry', async () => {
		expect(await db().journalEntry.count()).toBe(0);
	});

	it('forecasts the year from what is left of the previous one', async () => {
		const report = await budget.budgetReport();
		expect(report).toMatchObject({ year: 2027, asOf: '2027-03-10' });
		const sales = report.rows.find((r) => r.name === 'Ventes')!;
		expect(sales).toMatchObject({
			previousCents: 70000,
			previousToDateCents: 20000,
			actualCents: 30000,
			budgetCents: 100000,
			forecastCents: 80000
		});
		// The balance today, plus what the year still has to bring
		expect(report.endCents).toBe(100000 + 50000);
	});

	it('goes from sales to result, then back to cash without the depreciation', async () => {
		const { totals } = (await budget.budgetReport()).statement;
		expect(totals.ebe).toMatchObject({ previous: 70000, forecast: 80000, budget: 100000 });
		expect(totals.net).toMatchObject({ previous: 60000, forecast: 68000 });
		expect(totals.selfFinancing.forecast).toBe(80000);
		// Two months out of twelve have gone by
		expect(totals.net.toDate).toBe(30000 - 2000);
		expect(totals.cash.toDate).toBe(30000);
	});

	it('reads a finished year whole', async () => {
		const { rows } = await budget.budgetReport(2026);
		expect(rows.every((r) => r.forecastCents === r.actualCents)).toBe(true);
	});

	it('prefills next year without overwriting', async () => {
		await budget.prefillNextBudget(2027);
		const sales = (await budget.budgetReport()).rows.find((r) => r.name === 'Ventes')!;
		expect(sales.nextCents).toBe(80000);
		await budget.setBudget(2028, new Map([[sales.id, 5]]));
		expect(await budget.prefillNextBudget(2027)).toBe(0);
	});

	it('refuses an unknown account', async () => {
		const other = readStarter(starterCsv.history.replaceAll('00000000001', '999'));
		await expect(importStarter([other])).rejects.toThrow('inconnu');
	});
});
