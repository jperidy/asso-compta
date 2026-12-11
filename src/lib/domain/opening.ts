import { parseCsv } from './csv';
import { parseHundredths } from './money';
import type { Line } from './accounting';

export interface OpeningRow {
	accountCode: string;
	side: 'debit' | 'credit';
	cents: number;
}

export const carriedCredit = '110';
export const carriedDebit = '119';

/** The balances the books start from; what is left to balance them is the carried-forward result */
export function openingLines(rows: OpeningRow[]): Line[] {
	const lines = rows
		.filter((row) => row.cents !== 0)
		.map((row): Line =>
			row.side === 'debit'
				? { accountCode: row.accountCode, debitCents: row.cents, creditCents: 0 }
				: { accountCode: row.accountCode, debitCents: 0, creditCents: row.cents }
		);
	const gap = lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
	if (gap > 0) lines.push({ accountCode: carriedCredit, debitCents: 0, creditCents: gap });
	if (gap < 0) lines.push({ accountCode: carriedDebit, debitCents: -gap, creditCents: 0 });
	return lines;
}

export const usualOpeningAccounts = [
	{ code: '512', label: 'Banque', side: 'debit' },
	{ code: '53', label: 'Caisse', side: 'debit' },
	{ code: '411', label: 'Clients à encaisser', side: 'debit' },
	{ code: '401', label: 'Fournisseurs à payer', side: 'credit' },
	{ code: '164', label: 'Emprunts', side: 'credit' }
] as const;

export interface OpeningCsvRow extends OpeningRow {
	label: string;
}

const column = (header: string[], names: string[]) =>
	header.findIndex((name) => names.includes(name.trim().toLowerCase()));

/** A trial balance: one line per account with its debit or credit, as the accountant hands it over */
export function parseOpeningCsv(content: string): OpeningCsvRow[] {
	const separator = content.split('\n', 1)[0]!.includes(';') ? ';' : ',';
	const [header = [], ...records] = parseCsv(content, separator);
	const code = column(header, ['compte', 'numéro de compte', 'numero de compte']);
	const label = column(header, ['libellé', 'libelle']);
	const debit = column(header, ['débit', 'debit']);
	const credit = column(header, ['crédit', 'credit']);
	if (code < 0 || debit < 0 || credit < 0) {
		throw new Error('Colonnes attendues : Compte, Libellé, Débit, Crédit.');
	}
	const rows: OpeningCsvRow[] = [];
	records.forEach((cells, index) => {
		const accountCode = (cells[code] ?? '').trim();
		if (!/^\d{2,8}$/.test(accountCode)) {
			throw new Error(`Ligne ${index + 2} : numéro de compte illisible.`);
		}
		for (const [side, position] of [
			['debit', debit],
			['credit', credit]
		] as const) {
			const raw = (cells[position] ?? '').trim();
			if (!raw) continue;
			const cents = parseHundredths(raw);
			if (cents === null || cents < 0) throw new Error(`Ligne ${index + 2} : montant illisible.`);
			if (cents) {
				rows.push({
					accountCode,
					side,
					cents,
					label: (cells[label] ?? '').trim() || `Compte ${accountCode}`
				});
			}
		}
	});
	if (!rows.length) throw new Error('Le fichier ne contient aucun solde.');
	return rows;
}
