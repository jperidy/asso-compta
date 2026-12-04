import { addDays } from './dates';
import type { StatementLine } from './ofx';

const same = (line: Omit<StatementLine, 'fitid'>) =>
	JSON.stringify([line.date, line.amountCents, line.label, line.reference]);

export function newLines(incoming: StatementLine[], existing: StatementLine[]) {
	const known = new Set(existing.map((line) => line.fitid));
	const present = new Set(incoming.map((line) => line.fitid));
	// Some banks change identifiers between downloads: an operation whose identifier has
	// disappeared from the file may come back, identical, under another one
	const renamable = new Map<string, number>();
	for (const line of existing) {
		if (present.has(line.fitid)) continue;
		renamable.set(same(line), (renamable.get(same(line)) ?? 0) + 1);
	}
	return incoming.filter((line) => {
		if (known.has(line.fitid)) return false;
		known.add(line.fitid);
		const left = renamable.get(same(line)) ?? 0;
		if (left) renamable.set(same(line), left - 1);
		return !left;
	});
}

export interface DatedAmount {
	date: string;
	amountCents: number;
}

export function balanceHistory(
	balanceCents: number,
	balanceDate: string,
	lines: DatedAmount[],
	knownSince = balanceDate
) {
	const daily = new Map<string, number>();
	for (const line of lines) daily.set(line.date, (daily.get(line.date) ?? 0) + line.amountCents);
	const points: { date: string; balanceCents: number }[] = [];
	const first = [knownSince, ...daily.keys()].sort()[0]!;
	let balance = balanceCents;
	for (let date = balanceDate; date >= first; date = addDays(date, -1)) {
		points.push({ date, balanceCents: balance });
		balance -= daily.get(date) ?? 0;
	}
	return points.reverse();
}

export function sumHistories(histories: ReturnType<typeof balanceHistory>[]) {
	if (!histories.length) return [];
	// Only the period every account covers can be added up
	const start = histories
		.map((h) => h[0]!.date)
		.sort()
		.at(-1)!;
	const end = histories.map((h) => h.at(-1)!.date).sort()[0]!;
	const totals = new Map<string, number>();
	for (const history of histories) {
		for (const point of history) {
			if (point.date < start || point.date > end) continue;
			totals.set(point.date, (totals.get(point.date) ?? 0) + point.balanceCents);
		}
	}
	return [...totals]
		.map(([date, balanceCents]) => ({ date, balanceCents }))
		.sort((a, b) => a.date.localeCompare(b.date));
}

export const lineStates = {
	'a-traiter': 'À traiter',
	rapprochee: 'Rapprochée',
	classee: 'Classée',
	ignoree: 'Ignorée',
	historique: 'Historique'
} as const;

export type LineState = keyof typeof lineStates;

export const isLineState = (value: string): value is LineState => Object.hasOwn(lineStates, value);

export function lineState(line: {
	posted: boolean;
	ignored: boolean;
	archived: boolean;
	matches: unknown[];
}) {
	if (line.matches.length) return 'rapprochee';
	if (line.archived && !line.posted && !line.ignored) return 'historique';
	if (line.posted) return 'classee';
	return line.ignored ? 'ignoree' : 'a-traiter';
}

export const normalizeLabel = (label: string) =>
	label
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toUpperCase()
		.replace(/\s+/g, ' ')
		.trim();

export const matchesPattern = (label: string, pattern: string) =>
	normalizeLabel(label).includes(normalizeLabel(pattern));

/** Every word searched is in the label, whatever the order, case and accents */
export const matchesSearch = (label: string, search: string) =>
	normalizeLabel(search)
		.split(' ')
		.every((word) => matchesPattern(label, word));

/** The stable beginning of a label: references and dates change from one month to the next */
export function suggestPattern(label: string) {
	const stable: string[] = [];
	for (const word of label.split(' ')) {
		if (/\d/.test(word)) {
			if (stable.length) break;
		} else stable.push(word);
	}
	const result = stable.slice(0, 5).join(' ');
	return result.length < 3 ? label : result;
}

export function guessMethod(label: string) {
	const text = normalizeLabel(label);
	if (text.startsWith('PRLV')) return 'DIRECT_DEBIT' as const;
	if (/\bCHE?Q(UE)?\b/.test(text)) return 'CHEQUE' as const;
	if (/\bCB\b|^\d{6} CB/.test(text)) return 'CARD' as const;
	return 'TRANSFER' as const;
}

export interface Candidate {
	key: string;
	name: string;
	/** Positive when money comes in, negative when it goes out */
	amountCents: number;
	date: string;
	paid: boolean;
}

export const dayGap = (a: string, b: string) =>
	Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

const commonWords = new Set(
	'AVEC CHEZ DES DEVIS FACTURE FAC FRAIS LES NOTE PAR POUR PRLV SAS SARL SEPA SUR TICKET VIR'.split(
		' '
	)
);

const words = (text: string) =>
	normalizeLabel(text)
		.split(/[^A-Z0-9]+/)
		.filter((word) => word.length > 2 && !commonWords.has(word));

const mentions = (label: string, name: string) => {
	const present = new Set(words(label));
	return words(name).some((word) => present.has(word));
};

export function plausible(line: DatedAmount, candidate: Candidate) {
	if (Math.sign(candidate.amountCents) !== Math.sign(line.amountCents)) return false;
	// A recorded payment must be close to the bank date, an open invoice only has to exist
	return candidate.paid
		? dayGap(line.date, candidate.date) <= 10
		: candidate.date <= addDays(line.date, 7);
}

export function suggest(line: DatedAmount & { label: string }, candidates: Candidate[]) {
	return candidates
		.filter((c) => c.amountCents === line.amountCents && plausible(line, c))
		.map((candidate) => ({
			...candidate,
			named: mentions(line.label, candidate.name),
			gap: dayGap(line.date, candidate.date)
		}))
		.sort((a, b) => Number(b.named) - Number(a.named) || a.gap - b.gap);
}

/** Suggestions safe enough to be accepted in bulk: one named candidate that no other line wants */
export function obviousMatches<Line extends DatedAmount & { id: number; label: string }>(
	lines: Line[],
	candidates: Candidate[]
) {
	const found = lines.flatMap((line) => {
		const named = suggest(line, candidates).filter((c) => c.named);
		const best = named.filter((c) => c.gap === Math.min(...named.map((n) => n.gap)));
		return best.length === 1 ? [{ lineId: line.id, key: best[0]!.key }] : [];
	});
	return found.filter((match) => found.filter((m) => m.key === match.key).length === 1);
}
