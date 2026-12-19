import { isIsoDate } from './dates';

/** A fixed asset as the accountant's register lists it */
export interface RegisterLine {
	reference: string;
	accountCode: string;
	label: string;
	date: string;
	amountCents: number;
}

/** The columns of the accountant's file, as letters (A, B… AA) */
export interface RegisterColumns {
	reference: string;
	accountCode: string;
	label: string;
	date: string;
	amount: string;
}

export const columnNumber = (letters: string) =>
	[...letters.trim().toUpperCase()].reduce(
		(sum, letter) => sum * 26 + letter.charCodeAt(0) - 64,
		0
	) - 1;

const validColumn = (letters: string) => /^[A-Za-z]{1,2}$/.test(letters.trim());

function readDay(value: string) {
	const french = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
	const day = french ? `${french[3]}-${french[2]}-${french[1]}` : value.trim().slice(0, 10);
	return isIsoDate(day) ? day : null;
}

function readCents(value: string) {
	const cleaned = value.replace(/[\s€\u00a0]/g, '').replace(',', '.');
	if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
	return Math.round(Number(cleaned) * 100);
}

/**
 * The lines of a register read from the rows of a sheet. A row without a reference, a date or an amount
 * is a title, a total or a note: it is left out, and counted so that the reader can see how many.
 */
export function readRegister(rows: string[][], columns: RegisterColumns) {
	const letters = Object.values(columns);
	if (!letters.every(validColumn))
		throw new Error('Indiquez chaque colonne par sa lettre (A, B, AA…).');
	const at = Object.fromEntries(
		Object.entries(columns).map(([name, letter]) => [name, columnNumber(letter)])
	) as Record<keyof RegisterColumns, number>;
	const lines: RegisterLine[] = [];
	let skipped = 0;
	for (const row of rows) {
		const reference = (row[at.reference] ?? '').trim();
		const date = readDay(row[at.date] ?? '');
		const amountCents = readCents(row[at.amount] ?? '');
		if (!reference || !date || amountCents === null) {
			if (row.some((cell) => cell?.trim())) skipped++;
			continue;
		}
		lines.push({
			reference,
			accountCode: (row[at.accountCode] ?? '').trim(),
			label: (row[at.label] ?? '').replace(/\s+/g, ' ').trim(),
			date,
			amountCents
		});
	}
	const twice = lines.find(
		(line, index) => lines.findIndex((other) => other.reference === line.reference) !== index
	);
	if (twice)
		throw new Error(`La référence « ${twice.reference} » figure deux fois dans le fichier.`);
	return { lines, skipped };
}

export interface Candidate {
	id: number;
	accountCode: string;
	label: string;
	date: string;
	amountCents: number;
}

const words = (text: string) =>
	new Set(
		text
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.split(/[^a-z0-9]+/)
			.filter((word) => word.length > 2)
	);

const sharedWords = (a: string, b: string) => {
	const other = words(b);
	return [...words(a)].filter((word) => other.has(word)).length;
};

/** The first digits of an account are its class: 2154 and 21500000 are the same account */
const sameAccount = (a: string, b: string) => !!a && !!b && a.slice(0, 3) === b.slice(0, 3);

export type Confidence = 'exact' | 'probable' | 'none';

/**
 * The value of the inventory that most likely is a line of the register: same date and amount, the account
 * and the words of the label deciding between several. Several register lines may share one value.
 */
export function proposeMatch(line: RegisterLine, candidates: Candidate[]) {
	const same = candidates.filter(
		(candidate) => candidate.date === line.date && candidate.amountCents === line.amountCents
	);
	const score = (candidate: Candidate) =>
		(sameAccount(candidate.accountCode, line.accountCode) ? 2 : 0) +
		Math.min(1, sharedWords(candidate.label, line.label));
	const best = [...same].sort((a, b) => score(b) - score(a))[0];
	if (!best) return { id: null, confidence: 'none' as Confidence };
	const sure = same.length === 1 || score(best) > score(same.find((other) => other !== best)!);
	return { id: best.id, confidence: (sure ? 'exact' : 'probable') as Confidence };
}

export type Movement =
	'unchanged' | 'added' | 'removed' | 'added-removed' | 'partly-removed' | 'removed-before';

export const movementNames: Record<Movement, string> = {
	unchanged: 'Inchangé',
	added: 'Ajouté dans l’exercice',
	removed: 'Sorti dans l’exercice',
	'added-removed': 'Ajouté et sorti dans l’exercice',
	'partly-removed': 'Sorti en partie',
	'removed-before': 'Sorti avant l’exercice'
};

export interface Piece {
	disposed: boolean;
	/** Empty when the item left the park without a date being noted */
	disposalDate: string;
	reason: string;
}

/**
 * What happened to a value over a fiscal year: bought in it, or left the park (scrapped, sold) in it or
 * before. A value leaves when every item it covers has; some only, and it is said to be partly gone.
 */
export function movementOf(
	line: { date: string },
	pieces: Piece[],
	bounds: { startDate: string; endDate: string }
) {
	const gone = pieces.filter(
		(piece) => piece.disposed && (!piece.disposalDate || piece.disposalDate <= bounds.endDate)
	);
	const added = !!line.date && line.date >= bounds.startDate && line.date <= bounds.endDate;
	const dates = gone
		.map((piece) => piece.disposalDate)
		.filter(Boolean)
		.sort();
	const date = dates.at(-1) ?? '';
	const reason = [...new Set(gone.map((piece) => piece.reason).filter(Boolean))].join(' ; ');
	const all = pieces.length > 0 && gone.length === pieces.length;
	let kind: Movement = 'unchanged';
	if (all) {
		kind = date && date < bounds.startDate ? 'removed-before' : added ? 'added-removed' : 'removed';
	} else if (gone.length) kind = 'partly-removed';
	else if (added) kind = 'added';
	return { kind, date: all || gone.length ? date : '', reason: all || gone.length ? reason : '' };
}
