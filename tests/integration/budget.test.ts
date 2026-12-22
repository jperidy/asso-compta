import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cashSteps, ebeSteps, resultSteps } from '#lib/domain/charts';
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

	it('draws cascades whose steps add up to the totals', async () => {
		const report = await budget.budgetReport();
		const { totals } = report.statement;
		for (const steps of [
			resultSteps(report.values, 'forecast'),
			ebeSteps(report.values, report.year),
			cashSteps(report.values, totals, 'forecast', 1000, report.endCents!)
		]) {
			let level = 0;
			for (const step of steps) {
				if (!step.total) level += step.cents;
				else if (step !== steps[0]) expect(step.cents).toBe(level);
				if (step.total) level = step.cents;
			}
		}
		expect(resultSteps(report.values, 'forecast').at(-1)!.cents).toBe(totals.net.forecast);
		expect(report.series.at(-1)).toMatchObject({ year: 2027, forecast: true, revenueCents: 80000 });
		expect(report.series.at(-2)).toMatchObject({ year: 2026, revenueCents: 70000, partial: true });
	});

	it('names who gave each subsidy', async () => {
		await expect(budget.saveFunder({ name: 'Vide', patterns: ' , ' })).rejects.toThrow('mot');
		await budget.saveFunder({ name: 'Mairie', patterns: 'commune' });
		await expect(budget.saveFunder({ name: 'Mairie', patterns: 'x' })).rejects.toThrow('déjà');
		const report = await budget.budgetReport();
		expect(report.funding.totals).toHaveLength(report.series.length);
	});

	it('links a funder to the organisation as a contact', async () => {
		const contact = await db().contact.create({ data: { name: 'Département', kind: 'CLIENT' } });
		await budget.saveFunder({ name: 'Département', patterns: 'dept', contactId: contact.id });
		const funder = (await budget.listFunders()).find((f) => f.name === 'Département');
		expect(funder?.contact?.id).toBe(contact.id);
		await expect(
			budget.saveFunder({ name: 'Fantôme', patterns: 'x', contactId: 99999 })
		).rejects.toThrow('n’existe plus');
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

describe('loan instalments', () => {
	it('shows their interest with the financial costs, whatever line they are sorted on', async () => {
		const add = (name: string, role: 'LOAN_REPAYMENT' | 'FINANCIAL_COST', position: number) =>
			db().budgetLine.create({ data: { name, section: '', role, position } });
		const capital = await add('Capital rendu', 'LOAN_REPAYMENT', 90);
		const interest = await add('Intérêts payés', 'FINANCIAL_COST', 91);
		for (const [code, budgetLineId] of [
			['164', capital.id],
			['6611', interest.id]
		] as const) {
			await db().account.upsert({
				where: { code },
				create: { code, label: code, budgetLineId },
				update: { budgetLineId }
			});
		}
		const { accountId } = await db().bankTransaction.findFirstOrThrow();
		await db().bankTransaction.create({
			data: {
				accountId,
				fitid: 'LOAN1',
				date: '2027-03-01',
				amountCents: -13973,
				label: 'ECH PRET CAP 137,80 INT. 1,93',
				budgetLineId: capital.id
			}
		});
		const { rows } = await budget.budgetReport();
		expect(rows.find((r) => r.id === capital.id)?.actualCents).toBe(-13780);
		expect(rows.find((r) => r.id === interest.id)?.actualCents).toBe(-193);
	});
});

describe('imported history', () => {
	it('can prove an expense was paid', async () => {
		const { createPurchase, getPurchase } = await import('#lib/server/services/purchases');
		const { accountId } = await db().bankTransaction.findFirstOrThrow();
		await db().bankAccount.update({ where: { id: accountId }, data: { accountCode: '512' } });
		const old = await db().bankTransaction.create({
			data: {
				accountId,
				fitid: 'OLD1',
				date: '2027-01-15',
				amountCents: -4200,
				label: 'VIR VOILIER SARL',
				archived: true
			}
		});
		const { id: categoryId } = await db().category.findFirstOrThrow({
			where: { kind: 'EXPENSE', isAsset: false }
		});
		const contact = await db().contact.create({ data: { name: 'Voilier SARL', kind: 'SUPPLIER' } });
		const purchase = await createPurchase({
			contactId: contact.id,
			claimantName: '',
			label: 'Cordages',
			supplierRef: '',
			invoiceDate: old.date,
			dueDate: null,
			amountCents: -old.amountCents,
			categoryId,
			needsReview: false
		});
		await bank.reconcile(old.id, [`purchase:${purchase.id}`]);
		expect((await getPurchase(purchase.id))?.paymentDate).toBe(old.date);
		await bank.undo(old.id);
		expect((await getPurchase(purchase.id))?.paymentDate).toBeNull();
	});
});

describe('spending without a budget line', () => {
	it('leaves out ignored and incoming operations, and expects more for the year in progress', async () => {
		const { accountId } = await db().bankTransaction.findFirstOrThrow();
		const add = (fitid: string, date: string, amountCents: number, ignored = false) =>
			db().bankTransaction.create({
				data: { accountId, fitid, date, amountCents, label: fitid, ignored }
			});
		await add('U1', '2026-05-01', -30000);
		await add('U2', '2026-06-01', -99900, true);
		await add('U3', '2026-07-01', 5000);
		const before = (await budget.budgetReport()).series;
		expect(before.find((p) => p.year === 2026)?.unclassifiedCents).toBe(-30000);
		const current = before.find((p) => p.year === 2027)!;
		const toDate = -4200;
		expect(current.unclassifiedCents).toBeLessThanOrEqual(toDate);
		expect((await budget.budgetReport(2026)).series.find((p) => p.year === 2026)).toMatchObject({
			unclassifiedCents: -30000
		});
	});
});
