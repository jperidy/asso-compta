import { depreciationAccount, depreciationLines } from '#lib/domain/depreciation';
import { formatDate } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { assetSchedule } from './inventory';
import { post, reverseSource } from './ledger';

const source = (yearId: number) => ({ type: 'DEPRECIATION', id: yearId });

const isPosted = (yearId: number) =>
	db().journalEntry.count({
		where: { sourceType: 'DEPRECIATION', sourceId: yearId, reversesId: null, reversedBy: null }
	});

export async function proposeDepreciation(yearId: number) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	const schedule = await assetSchedule(Number(year.startDate.slice(0, 4)));
	const usable = schedule.rows.filter((row) => row.yearCents > 0 && row.accountCode);
	const byAccount = new Map<string, number>();
	for (const row of usable) {
		byAccount.set(row.accountCode, (byAccount.get(row.accountCode) ?? 0) + row.yearCents);
	}
	return {
		year,
		posted: (await isPosted(yearId)) > 0,
		accounts: [...byAccount].map(([assetCode, yearCents]) => ({
			assetCode,
			depreciationCode: depreciationAccount(assetCode),
			yearCents
		})),
		withoutAccount: schedule.rows.filter((row) => row.yearCents > 0 && !row.accountCode).length
	};
}

export async function postDepreciation(yearId: number) {
	const proposal = await proposeDepreciation(yearId);
	const { year } = proposal;
	if (year.closed) throw new BusinessError(`L’exercice ${year.label} est clôturé.`);
	if (proposal.posted) throw new BusinessError('Les dotations de cet exercice sont déjà passées.');
	const lines = depreciationLines(proposal.accounts);
	if (!lines.length) throw new BusinessError('Aucune dotation à comptabiliser.');
	return db().$transaction(async (tx) => {
		for (const { accountCode } of lines.slice(1)) {
			await tx.account.upsert({
				where: { code: accountCode },
				create: {
					code: accountCode,
					label: `Amortissements ${accountCode.slice(2)}`,
					custom: true
				},
				update: {}
			});
		}
		await post(
			tx,
			{
				journal: 'OD',
				date: year.endDate,
				label: `Dotations aux amortissements au ${formatDate(year.endDate)}`,
				pieceRef: `AMO-${year.label}`,
				pieceDate: year.endDate,
				lines
			},
			source(yearId)
		);
		return lines.length - 1;
	});
}

export const cancelDepreciation = (yearId: number) =>
	db().$transaction((tx) => reverseSource(tx, source(yearId), ['OD']));
