import { byPrefix, roleOfAccount } from '#lib/domain/landing';
import { db } from '../db';
import { BusinessError } from '../errors';

/** The sales accounts the books or the past years use, with the activity each belongs to */
export async function listSalesAccounts() {
	const [lines, past, chart, chosen] = await Promise.all([
		db().journalLine.findMany({
			where: { accountCode: { startsWith: '70' } },
			select: { accountCode: true },
			distinct: ['accountCode']
		}),
		db().pastAmount.findMany({
			where: { accountCode: { startsWith: '70' } },
			select: { accountCode: true, label: true }
		}),
		db().account.findMany({ select: { code: true, label: true } }),
		db().activityAccount.findMany()
	]);
	const labels = new Map(chart.map((account) => [account.code, account.label]));
	const pastLabels = new Map(past.map((row) => [row.accountCode, row.label]));
	const activities = new Map(chosen.map((row) => [row.accountCode, row.activity]));
	const codes = new Set([
		...lines.map((line) => line.accountCode),
		...past.map((row) => row.accountCode),
		...chosen.map((row) => row.accountCode)
	]);
	return [...codes].sort().map((code) => ({
		code,
		label: labels.get(code) || pastLabels.get(code) || byPrefix(labels, code) || code,
		activity: activities.get(code) ?? ''
	}));
}

export const listActivityBudgets = (year: number) =>
	db().activityBudget.findMany({ where: { year } });

export async function saveActivities(accounts: Map<string, string>) {
	for (const [code, name] of accounts) {
		if (!/^\d{2,12}$/.test(code) || roleOfAccount(code) !== 'REVENUE') {
			throw new BusinessError(`${code} n’est pas un compte de ventes.`);
		}
		if (name.length > 100) throw new BusinessError('Un nom d’activité tient en 100 caractères.');
	}
	await db().$transaction(
		[...accounts].map(([accountCode, activity]) =>
			activity.trim()
				? db().activityAccount.upsert({
						where: { accountCode },
						create: { accountCode, activity: activity.trim() },
						update: { activity: activity.trim() }
					})
				: db().activityAccount.deleteMany({ where: { accountCode } })
		)
	);
}

export async function saveActivityBudgets(year: number, amounts: Map<string, number | null>) {
	await db().$transaction(
		[...amounts].map(([activity, amountCents]) =>
			amountCents === null
				? db().activityBudget.deleteMany({ where: { year, activity } })
				: db().activityBudget.upsert({
						where: { year_activity: { year, activity } },
						create: { year, activity, amountCents },
						update: { amountCents }
					})
		)
	);
}
