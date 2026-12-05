import { lineState, lineStates } from '#lib/domain/bank';
import { toCsv } from '#lib/domain/csv';
import { formatDate } from '#lib/domain/dates';
import { toDecimalString } from '#lib/domain/money';
import { roles } from '#lib/domain/statement';
import { db } from '../db';
import { listTransactions } from '../services/bank';

type Filter = Parameters<typeof listTransactions>[0];

/** The operations of the list, with how each one was sorted and booked */
export async function bankCsv(filter: Filter) {
	const [lines, entries, accounts, matches] = await Promise.all([
		listTransactions(filter),
		db().journalEntry.findMany({
			where: { sourceType: { in: ['BANK', 'OPERATION'] }, reversesId: null, reversedBy: null },
			include: { lines: true }
		}),
		db().account.findMany(),
		db().bankMatch.findMany({
			include: { purchase: { include: { category: true } }, salesDocument: true }
		})
	]);
	const label = new Map(accounts.map((a) => [a.code, a.label]));
	const entry = new Map(entries.map((e) => [`${e.sourceType}:${e.sourceId}`, e]));

	const rows = lines.map((line) => {
		const codes: string[] = [];
		const pieces: string[] = [];
		const book = (key: string) => {
			const found = entry.get(key);
			if (!found) return;
			pieces.push(found.pieceRef);
			for (const { accountCode } of found.lines) {
				if (accountCode !== line.account.accountCode) codes.push(accountCode);
			}
		};
		if (line.posted) book(`BANK:${line.id}`);
		for (const match of matches.filter((m) => m.transactionId === line.id)) {
			if (match.purchase) {
				codes.push(match.purchase.category.accountCode);
				pieces.push(match.purchase.number);
			}
			if (match.salesDocument?.number) pieces.push(match.salesDocument.number);
			if (match.operationId) book(`OPERATION:${match.operationId}`);
		}
		return [
			line.account.name,
			formatDate(line.date),
			line.label,
			line.reference,
			toDecimalString(line.amountCents),
			lineStates[lineState(line)],
			line.budgetLine?.name ?? '',
			line.budgetLine ? roles[line.budgetLine.role] : '',
			codes.join(' + '),
			codes.map((code) => label.get(code) ?? '').join(' + '),
			pieces.join(' + ')
		];
	});
	return toCsv(
		[
			'Compte bancaire',
			'Date',
			'Libellé',
			'Référence',
			'Montant',
			'État',
			'Poste de budget',
			'Place au compte de résultat',
			'Comptes comptables',
			'Intitulés des comptes',
			'Pièces'
		],
		rows
	);
}
