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
