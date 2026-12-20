import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import * as activities from '#lib/server/services/activities';
import * as budget from '#lib/server/services/budget';
import { landingReport, saveRemaining } from '#lib/server/services/landing';
import { recordManualEntry } from '#lib/server/services/manual-entries';
import * as past from '#lib/server/services/past-accounts';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let wages: number;
let wear: number;

const entry = (date: string, debit: string, credit: string, cents: number) =>
	recordManualEntry({
		date,
		label: 'Écriture d’essai',
		pieceRef: '',
		reverse: false,
		rows: [
			{ accountCode: debit, debitCents: cents, creditCents: 0 },
			{ accountCode: credit, debitCents: 0, creditCents: cents }
		]
	});

const fec = (rows: [string, string, string, string][]) =>
	[
		'JournalCode|EcritureNum|EcritureDate|CompteNum|CompteLib|Debit|Credit',
		...rows.map(([date, account, debit, credit], i) =>
			['OD', i, date, account, 'Libellé', debit, credit].join('|')
		)
	].join('\n');

beforeAll(async () => {
	context = await freshDatabase();
	wages = (
		await budget.saveBudgetLine({
			name: 'Paie',
			section: 'Charges',
			role: 'STAFF',
			method: 'REPLAY'
		})
	).id;
	wear = (
		await budget.saveBudgetLine({
			name: 'Usure',
			section: 'Comptes',
			role: 'DEPRECIATION',
			method: 'BUDGET'
		})
	).id;
	await budget.setBudget(2026, new Map([[wages, -500000]]));
	await budget.setBudget(2026, new Map([[wear, -10000]]));
	await entry('2026-02-10', '6411', '421', 200000);
	await entry('2026-02-12', '411', '706', 800000);
});
afterAll(() => context.dispose());

const row = async (name: string) => (await landingReport(2026)).rows.find((r) => r.name === name)!;

describe('where the year should end', () => {
	it('expects the budget while no past year is known', async () => {
		expect(await row('Paie')).toMatchObject({
			actualCents: -200000,
			budgetCents: -500000,
			remainingCents: -300000,
			forecastCents: -500000
		});
		expect(await row('Usure')).toMatchObject({ actualCents: 0, forecastCents: -10000 });
		const report = await landingReport(2026);
		expect(report).toMatchObject({ previousCents: null, replayed: [] });
	});

	it('replays the dated entries of a year taken over', async () => {
		await past.importPastAccounts(
			2025,
			fec([
				['20250105', '6411', '1000,00', '0'],
				['20251231', '6411', '700,00', '0'],
				['20250610', '706', '0', '9000,00']
			])
		);
		expect(await row('Paie')).toMatchObject({
			previousCents: -170000,
			remainingCents: -70000,
			forecastCents: -270000
		});
		const report = await landingReport(2026);
		expect(report.replayed).toEqual([2025]);
		expect(report.series.map((p) => p.label ?? p.year)).toEqual([
			2025,
			'Budget 2026',
			'Atterrissage 2026'
		]);
		expect(await past.listPastYears()).toMatchObject([
			{ year: 2025, dated: true, productsCents: 900000, expensesCents: 170000 }
		]);
	});

	it('groups sales by activity and budgets them there', async () => {
		expect((await activities.listSalesAccounts()).map((a) => a.code)).toEqual(['706']);
		await activities.saveActivities(new Map([['706', 'Stages']]));
		await activities.saveActivityBudgets(2026, new Map([['Stages', 1000000]]));
		expect(await row('Stages')).toMatchObject({
			previousCents: 900000,
			budgetCents: 1000000,
			actualCents: 800000
		});
		expect(await landingReport(2026)).toMatchObject({
			revenueBudget: 1000000,
			revenueByActivity: true
		});
		await expect(activities.saveActivities(new Map([['6411', 'Paie']]))).rejects.toThrow(
			'compte de ventes'
		);
	});

	it('takes the typed remainder over the proposed one', async () => {
		const key = (await row('Paie')).key;
		await saveRemaining(2026, key, -10000);
		expect(await row('Paie')).toMatchObject({
			remainingCents: -10000,
			proposedCents: -70000,
			corrected: true,
			forecastCents: -210000
		});
		await entry('2026-02-12', '6411', '421', 4000);
		expect(await row('Paie')).toMatchObject({ remainingCents: -6000, forecastCents: -210000 });
		await saveRemaining(2026, key, null);
		expect(await row('Paie')).toMatchObject({ corrected: false, remainingCents: -70000 });
	});

	it('explains the proposal with the operations of the past year', async () => {
		const { explanation } = await row('Paie');
		expect(explanation.basis).toBe('history');
		expect(explanation.proposedCents).toBe(-70000);
		expect(explanation.shares.map((s) => [s.year, s.flow.date, s.flow.amountCents])).toEqual([
			[2025, '2025-12-31', -70000]
		]);
		expect(explanation.shares[0]!.flow.label).toBeTruthy();
	});

	it('keeps the reason given for a correction until it is dropped', async () => {
		const key = (await row('Paie')).key;
		await saveRemaining(2026, key, -20000, '  Assurance payée en juin  ');
		expect(await row('Paie')).toMatchObject({ note: 'Assurance payée en juin', corrected: true });
		await saveRemaining(2026, key, -30000);
		expect(await row('Paie')).toMatchObject({ note: '', remainingCents: -30000 });
		await saveRemaining(2026, key, null);
		expect(await row('Paie')).toMatchObject({ note: '', corrected: false });
		await expect(saveRemaining(2025, key, 0)).rejects.toThrow('année en cours');
		await expect(saveRemaining(2026, 'line:999', 0)).rejects.toThrow('année en cours');
	});

	it('refuses the year in progress and forgets a removed one', async () => {
		await expect(past.importPastAccounts(2999, fec([]))).rejects.toThrow('terminée');
		await past.deletePastYear(2025);
		expect(await db().pastAmount.count()).toBe(0);
		expect((await row('Paie')).previousCents).toBe(0);
	});
});
