import { openingLines, type OpeningRow } from '#lib/domain/opening';
import { isIsoDate } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';

const source = { type: 'OPENING', id: 1 };

export const openingPosted = async () =>
	(await db().journalEntry.count({
		where: { sourceType: 'OPENING', reversesId: null, reversedBy: null }
	})) > 0;

export async function postOpening(date: string, rows: (OpeningRow & { label?: string })[]) {
	if (!isIsoDate(date)) throw new BusinessError('Indiquez la date d’ouverture.');
	if (await openingPosted()) throw new BusinessError('Les soldes d’ouverture sont déjà saisis.');
	if (rows.some((row) => row.cents < 0))
		throw new BusinessError('Un montant ne peut pas être négatif.');
	const lines = openingLines(rows);
	if (!lines.length) throw new BusinessError('Saisissez au moins un solde.');
	const codes = [...new Set(lines.map((line) => line.accountCode))];
	const known = await db().account.findMany({ where: { code: { in: codes } } });
	const unknown = codes.filter((code) => !known.some((account) => account.code === code));
	const unlabelled = unknown.filter(
		(code) => !rows.some((row) => row.accountCode === code && row.label)
	);
	if (unlabelled.length) throw new BusinessError(`Compte inconnu : ${unlabelled.join(', ')}.`);
	// openingLines adds one line, the last, when the rows do not balance
	const carried = lines.length > rows.filter((row) => row.cents).length ? lines.at(-1) : undefined;
	await db().$transaction(async (tx) => {
		for (const code of unknown) {
			const label = rows.find((row) => row.accountCode === code)!.label!;
			await tx.account.create({ data: { code, label, custom: true } });
		}
		await post(
			tx,
			{
				journal: 'OD',
				date,
				label: 'Soldes d’ouverture',
				pieceRef: 'AN-OUVERTURE',
				pieceDate: date,
				lines
			},
			source
		);
	});
	return carried
		? { accountCode: carried.accountCode, cents: carried.debitCents || carried.creditCents }
		: null;
}

export const cancelOpening = () => db().$transaction((tx) => reverseSource(tx, source, ['OD']));
