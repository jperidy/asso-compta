import { isProfitAndLoss, readPastAccounts } from '#lib/domain/past-accounts';
import { today } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';

/** Replaces what was known of that year */
export async function importPastAccounts(year: number, content: string) {
	if (year >= Number(today().slice(0, 4))) {
		throw new BusinessError('Seule une année terminée se reprend ici.');
	}
	let read: ReturnType<typeof readPastAccounts>;
	try {
		read = readPastAccounts(content, year);
	} catch (failure) {
		throw new BusinessError((failure as Error).message);
	}
	await db().$transaction([
		db().pastAmount.deleteMany({ where: { year } }),
		db().pastAmount.createMany({
			data: read.rows.map((row) => ({
				...row,
				label: row.label.slice(0, 190),
				year,
				dated: read.dated
			}))
		})
	]);
	return read.rows.filter((row) => isProfitAndLoss(row.accountCode)).length;
}

export async function listPastYears() {
	const rows = await db().pastAmount.findMany({
		select: { year: true, dated: true, amountCents: true, accountCode: true }
	});
	return [...new Set(rows.map((row) => row.year))]
		.sort((a, b) => b - a)
		.map((year) => {
			const own = rows.filter((row) => row.year === year);
			const sum = (first: string) =>
				own.reduce((s, row) => (row.accountCode.startsWith(first) ? s + row.amountCents : s), 0);
			const productsCents = sum('7');
			const expensesCents = -sum('6');
			return {
				year,
				dated: own[0]!.dated,
				productsCents,
				expensesCents,
				resultCents: productsCents - expensesCents
			};
		});
}

export const deletePastYear = (year: number) => db().pastAmount.deleteMany({ where: { year } });
