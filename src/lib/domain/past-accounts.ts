import { parseCsv, parseCsvRecords } from './csv';
import { parseHundredths } from './money';

export interface PastRow {
	/** The last day of the year when only yearly figures are known */
	date: string;
	accountCode: string;
	label: string;
	/** Credit minus debit: an expense is negative */
	amountCents: number;
}

export const isProfitAndLoss = (accountCode: string) => /^[67]/.test(accountCode);

export class PastAccountsError extends Error {}

const amount = (value: string, row: number) => {
	const cents = parseHundredths(value || '0');
	if (cents === null) throw new PastAccountsError(`Ligne ${row} : montant illisible.`);
	return cents;
};

/** Adds up the lines of a same day and account, and drops what cancels out */
function grouped(rows: PastRow[]) {
	const sums = new Map<string, PastRow>();
	for (const row of rows) {
		const key = `${row.date} ${row.accountCode}`;
		const known = sums.get(key);
		if (known) known.amountCents += row.amountCents;
		else sums.set(key, { ...row });
	}
	return [...sums.values()].filter((row) => row.amountCents !== 0);
}

/** The accounting entries file every French bookkeeping software produces */
function fromFec(content: string, year: number) {
	const separator = content.slice(0, content.indexOf('\n')).includes('\t') ? '\t' : '|';
	const [header = [], ...lines] = parseCsv(content, separator);
	const names = header.map((name) => name.trim());
	const columns = ['JournalCode', 'EcritureNum', 'EcritureDate', 'CompteNum', 'Debit', 'Credit'];
	const missing = columns.filter((column) => !names.includes(column));
	if (missing.length) throw new PastAccountsError(`Colonnes manquantes : ${missing.join(', ')}`);
	const read = lines
		.map((cells, index) => {
			const value = (column: string) => (cells[names.indexOf(column)] ?? '').trim();
			const day = value('EcritureDate');
			return {
				row: index + 2,
				entry: `${value('JournalCode')} ${value('EcritureNum')}`,
				date: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`,
				accountCode: value('CompteNum'),
				label: value('CompteLib'),
				amountCents: amount(value('Credit'), index + 2) - amount(value('Debit'), index + 2)
			};
		})
		.filter((line) => line.accountCode);
	// The entry that closes the year empties every income and expense account into the result
	const closing = new Set(
		read.filter((line) => /^12[09]/.test(line.accountCode)).map((line) => line.entry)
	);
	return read
		.filter((line) => isProfitAndLoss(line.accountCode) && !closing.has(line.entry))
		.map(({ date, accountCode, label, amountCents, row }) => {
			if (!date.startsWith(`${year}-`)) {
				throw new PastAccountsError(`Ligne ${row} : cette écriture n’est pas de ${year}.`);
			}
			return { date, accountCode, label, amountCents };
		});
}

/** A yearly balance typed from the accounts: amounts read as in the income statement */
function fromBalance(content: string, year: number) {
	const rows = parseCsvRecords(content, ['Compte', 'Libellé', 'Montant']);
	return rows.flatMap((row, index) => {
		if (!row.Compte) return [];
		if (!isProfitAndLoss(row.Compte) || !/^\d{2,12}$/.test(row.Compte)) {
			throw new PastAccountsError(
				`Ligne ${index + 2} : ${row.Compte} n’est pas un compte de charges (6) ou de produits (7).`
			);
		}
		const cents = amount(row.Montant, index + 2);
		return [
			{
				date: `${year}-12-31`,
				accountCode: row.Compte,
				label: row['Libellé'],
				amountCents: row.Compte.startsWith('6') ? -cents : cents
			}
		];
	});
}

export function readPastAccounts(content: string, year: number) {
	const text = content.replace(/^\uFEFF/, '');
	const dated = text.startsWith('JournalCode');
	let rows: PastRow[];
	try {
		rows = grouped(dated ? fromFec(text, year) : fromBalance(text, year));
	} catch (failure) {
		if (failure instanceof PastAccountsError) throw failure;
		throw new PastAccountsError(failure instanceof Error ? failure.message : String(failure));
	}
	if (!rows.length) throw new PastAccountsError('Aucune charge ni aucun produit dans ce fichier.');
	return { dated, rows };
}
