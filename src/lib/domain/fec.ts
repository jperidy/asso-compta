import { toDecimalString } from './money';

export const fecColumns = [
	'JournalCode',
	'JournalLib',
	'EcritureNum',
	'EcritureDate',
	'CompteNum',
	'CompteLib',
	'CompAuxNum',
	'CompAuxLib',
	'PieceRef',
	'PieceDate',
	'EcritureLib',
	'Debit',
	'Credit',
	'EcritureLet',
	'DateLet',
	'ValidDate',
	'Montantdevise',
	'Idevise'
] as const;

export interface FecRow {
	journal: string;
	journalLabel: string;
	number: string;
	date: string;
	accountCode: string;
	accountLabel: string;
	auxCode: string;
	auxLabel: string;
	pieceRef: string;
	pieceDate: string;
	label: string;
	debitCents: number;
	creditCents: number;
	validDate: string;
}

const clean = (text: string) => text.replace(/[\t\r\n|]+/g, ' ').trim();
const compactDate = (date: string) => date.replaceAll('-', '');

export function toFec(rows: FecRow[]) {
	const body = rows.map((row) =>
		[
			row.journal,
			clean(row.journalLabel),
			row.number,
			compactDate(row.date),
			row.accountCode,
			clean(row.accountLabel),
			row.auxCode,
			clean(row.auxLabel),
			clean(row.pieceRef),
			compactDate(row.pieceDate),
			clean(row.label),
			toDecimalString(row.debitCents),
			toDecimalString(row.creditCents),
			'',
			'',
			compactDate(row.validDate),
			'',
			''
		].join('\t')
	);
	return [fecColumns.join('\t'), ...body].join('\r\n') + '\r\n';
}

export const fecFileName = (siret: string, closingDate: string) =>
	`${siret.replace(/\D/g, '').slice(0, 9) || '000000000'}FEC${compactDate(closingDate)}.txt`;
