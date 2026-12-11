import { parseCsv } from './csv';
import { isIsoDate } from './dates';
import { parseHundredths } from './money';
import type { StatementLine } from './ofx';

const aliases = {
	date: ['date', 'date operation', 'date opération', 'date de valeur'],
	label: ['libelle', 'libellé', 'label', 'intitule', 'intitulé', 'detail', 'détail'],
	amount: ['montant', 'amount'],
	debit: ['debit', 'débit'],
	credit: ['credit', 'crédit'],
	reference: ['reference', 'référence', 'numero de cheque', 'numéro de chèque']
} as const;

const unreadable = (row: number, what: string) => new Error(`Ligne ${row} : ${what} illisible.`);

function readDate(raw: string, row: number) {
	const text = raw.trim();
	const french = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
	const result = french ? `${french[3]}-${french[2]}-${french[1]}` : text;
	if (!isIsoDate(result)) throw unreadable(row, 'la date');
	return result;
}

function readAmount(raw: string, row: number) {
	const text = raw.trim();
	if (!text) return 0;
	const result = parseHundredths(text.replace(/^\+/, ''));
	if (result === null) throw unreadable(row, 'le montant');
	return result;
}

function hash(text: string) {
	let value = 5381;
	for (const char of text) value = (value * 33 + char.charCodeAt(0)) >>> 0;
	return value.toString(36);
}

const normalise = (name: string) => name.trim().toLowerCase();

export function parseBankCsv(content: string): StatementLine[] {
	const separator = content.split('\n', 1)[0]!.includes(';') ? ';' : ',';
	const [header = [], ...rows] = parseCsv(content, separator);
	const names = header.map(normalise);
	const column = (key: keyof typeof aliases) =>
		names.findIndex((name) => (aliases[key] as readonly string[]).includes(name));
	const [date, label, amount, debit, credit, reference] = (
		['date', 'label', 'amount', 'debit', 'credit', 'reference'] as const
	).map(column);
	if (date! < 0 || label! < 0 || (amount! < 0 && debit! < 0 && credit! < 0)) {
		throw new Error(
			'Colonnes attendues : Date, Libellé et Montant (ou Débit et Crédit), puis Référence si elle existe.'
		);
	}
	const seen = new Map<string, number>();
	const lines = rows.map((cells, index): StatementLine => {
		const row = index + 2;
		const cell = (position: number | undefined) => (cells[position ?? -1] ?? '').trim();
		const cents =
			amount! >= 0
				? readAmount(cell(amount), row)
				: readAmount(cell(credit), row) - Math.abs(readAmount(cell(debit), row));
		const day = readDate(cell(date), row);
		const text = cell(label).replace(/\s+/g, ' ') || 'Opération sans libellé';
		const key = `${day}|${cents}|${text}`;
		const occurrence = (seen.get(key) ?? 0) + 1;
		seen.set(key, occurrence);
		return {
			fitid: `csv-${day}-${cents}-${hash(text)}-${occurrence}`,
			date: day,
			amountCents: cents,
			label: text,
			reference: cell(reference)
		};
	});
	if (!lines.length) throw new Error('Le fichier ne contient aucune opération.');
	return lines;
}
