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

/**
 * Carries a total history back to a date where not every account was followed. Money moved
 * between the association's own accounts does not change the total, so only what came from or
 * went outside is undone, from an anchor date on; what the missing accounts received directly
 * (interest) is not known.
 */
export function extendHistory(
	history: { date: string; balanceCents: number }[],
	outside: DatedAmount[],
	since: string,
	anchor = history[0]?.date ?? ''
) {
	const from = history.findIndex((point) => point.date >= anchor);
	const known = history.slice(from < 0 ? -1 : from);
	const start = known[0];
	if (!start || since >= start.date) return history;
	const daily = new Map<string, number>();
	for (const line of outside) daily.set(line.date, (daily.get(line.date) ?? 0) + line.amountCents);
	const earlier: typeof history = [];
	let balance = start.balanceCents;
	for (let date = start.date; date > since;) {
		balance -= daily.get(date) ?? 0;
		date = addDays(date, -1);
		earlier.push({ date, balanceCents: balance });
	}
	return [...earlier.reverse(), ...known];
}

export const lineStates = {
	'a-traiter': 'À traiter',
	rapprochee: 'Rapprochée',
	classee: 'Classée',
	ignoree: 'Ignorée',
	historique: 'Historique'
} as const;

export type LineState = keyof typeof lineStates;

export const lineStateHelp: Record<LineState, string> = {
	'a-traiter': 'Pas encore expliquée : à rapprocher d’une dépense ou d’une facture, ou à classer.',
	rapprochee: 'Reliée à une dépense ou à une facture qu’elle paie.',
	classee: 'Rangée dans une catégorie sans facture (frais bancaires, salaires…).',
	ignoree: 'Mise de côté : elle ne produit aucune écriture.',
	historique: 'Antérieure à la reprise : déjà comptabilisée ailleurs, elle n’est pas retraitée.'
};

export const isLineState = (value: string): value is LineState => Object.hasOwn(lineStates, value);

export function lineState(line: {
	posted: boolean;
	ignored: boolean;
	archived: boolean;
	matches: unknown[];
}): LineState {
	if (line.matches.length) return 'rapprochee';
	if (line.archived && !line.posted && !line.ignored) return 'historique';
	if (line.posted) return 'classee';
	return line.ignored ? 'ignoree' : 'a-traiter';
}

// Rules are tried against the same labels again and again
const normalized = new Map<string, string>();

export function normalizeLabel(label: string) {
	let result = normalized.get(label);
	if (result === undefined) {
		result = label
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toUpperCase()
			.replace(/\s+/g, ' ')
			.trim();
		if (normalized.size > 20000) normalized.clear();
		normalized.set(label, result);
	}
	return result;
}

/** A star in the pattern stands for any text */
export function matchesPattern(label: string, pattern: string) {
	const text = normalizeLabel(label);
	let from = 0;
	return pattern
		.split('*')
		.map(normalizeLabel)
		.every((part) => {
			const at = text.indexOf(part, from);
			from = at + part.length;
			return at >= 0;
		});
}

export interface Rule {
	pattern: string;
	minCents: number;
}

/** A rule with a minimum amount beats the general one, then the most specific text wins */
export const bestRule = <Found extends Rule>(
	line: { label: string; amountCents: number },
	rules: Found[]
) =>
	rules
		.filter((rule) => Math.abs(line.amountCents) >= rule.minCents)
		.sort((a, b) => b.minCents - a.minCents || b.pattern.length - a.pattern.length)
		.find((rule) => matchesPattern(line.label, rule.pattern));

const figure = (text: string) =>
	Math.round(Number(text.replace(/\s/g, '').replace(',', '.')) * 100);

/** Reads "CAP 137,80 … INT. 1,93" from a loan instalment, if both add up to its amount */
export function loanSplit(label: string, amountCents: number) {
	const capital = /\bCAP\.? *(\d[\d ]*,\d{2})/.exec(normalizeLabel(label))?.[1];
	const interest = /\bINT\.? *(\d[\d ]*,\d{2})/.exec(normalizeLabel(label))?.[1];
	if (!capital || !interest) return null;
	const split = { capitalCents: figure(capital), interestCents: figure(interest) };
	return split.capitalCents + split.interestCents === Math.abs(amountCents) ? split : null;
}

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

/**
 * The choices to put first when classifying an operation: the one its rule gives, then what was
 * chosen most often for operations with a similar label
 */
export function usualTargets(ruleTarget: string | null, past: string[], max = 4) {
	const counts = new Map<string, number>();
	for (const target of past) counts.set(target, (counts.get(target) ?? 0) + 1);
	const byUse = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
	return [...new Set([...(ruleTarget ? [ruleTarget] : []), ...byUse])].slice(0, max);
}

/** The options with the preferred ones right after the first (empty) choice, keeping the order of the rest */
export function preferOptions<T extends [string, string]>(options: T[], preferred: string[]) {
	const head = options.filter(([value]) => value === '');
	const chosen = preferred.flatMap((value) => options.filter((option) => option[0] === value));
	const rest = options.filter(([value]) => value !== '' && !preferred.includes(value));
	return [...head, ...chosen, ...rest];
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
	/** The payment date when there is one, else the date of the invoice */
	date: string;
	paid: boolean;
	/** Part of amountCents already paid by another means than cash, same sign: only linked */
	settledCents?: number;
	/** The date of the invoice, paid or not */
	issued?: string;
	dueDate?: string | null;
	/** Numbers printed on the invoice, which a bank label may repeat */
	refs?: string[];
	/** Wordings of earlier bank labels the user tied to this supplier or customer */
	aliases?: string[];
}

export const dayGap = (a: string, b: string) =>
	Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

const signedDays = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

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
	// Banks often glue the words of a name together
	const glued = normalizeLabel(name).replace(/[^A-Z0-9]/g, '');
	return words(name).some((word) => present.has(word)) || (glued.length > 4 && present.has(glued));
};

const squeezed = (text: string) => normalizeLabel(text).replace(/[^A-Z0-9]/g, '');

/** An invoice number repeated in the label ties the operation to that invoice, whatever the name */
export function cites(label: string, refs: string[] = []) {
	const text = squeezed(label);
	return refs.some((ref) => {
		const wanted = squeezed(ref);
		return wanted.length >= 5 && /\d{3}/.test(wanted) && text.includes(wanted);
	});
}

const known = (label: string, aliases: string[] = []) => {
	const present = new Set(words(label));
	return aliases.some((alias) => {
		const wanted = words(alias);
		return wanted.length > 0 && wanted.every((word) => present.has(word));
	});
};

const namedIn = (label: string, candidate: Candidate) =>
	mentions(label, candidate.name) || known(label, candidate.aliases);

/** The part of a bank label worth remembering for a supplier: its first meaningful words */
export function aliasOf(label: string) {
	const kept = normalizeLabel(label)
		.split(/[^A-Z0-9]+/)
		.filter((word) => word.length > 2 && !commonWords.has(word) && !/\d{3}/.test(word));
	const alias = kept.slice(0, 3).join(' ');
	return alias.length >= 5 ? alias : null;
}

/** Something other than the amount and the date ties the candidate to the line */
export const isTied = (line: { label: string }, candidate: Candidate) =>
	namedIn(line.label, candidate) || cites(line.label, candidate.refs);

/** An open invoice older than this is only believable when the label names it */
const staleAfterDays = 360;

export function plausible(line: DatedAmount & { label?: string }, candidate: Candidate) {
	if (Math.sign(candidate.amountCents) !== Math.sign(line.amountCents)) return false;
	// A recorded payment must be close to the bank date
	if (candidate.paid) return dayGap(line.date, candidate.date) <= 10;
	// An open invoice must exist, and an old one needs more than its amount
	if (candidate.date > addDays(line.date, 7)) return false;
	return (
		dayGap(line.date, candidate.date) <= staleAfterDays ||
		(line.label !== undefined && isTied({ label: line.label }, candidate))
	);
}

/** A payment may differ from its invoice by a few cents (rounding, currency conversion) */
export const gapToleranceCents = 10;

/** The tolerance as read in French: « 10 centimes » */
export const toleranceLabel = `${gapToleranceCents} centimes`;

/** How much the dates say: paid close to the bank date, or an open invoice settled on time */
function dateScore(line: DatedAmount, candidate: Candidate) {
	if (candidate.paid) {
		const gap = dayGap(line.date, candidate.date);
		return gap <= 1 ? 20 : gap <= 3 ? 12 : 5;
	}
	const issued = candidate.issued ?? candidate.date;
	const sinceInvoice = signedDays(issued, line.date);
	// Paid before the invoice was dated: possible (advance, direct debit), but less likely
	if (sinceInvoice < 0) return -10;
	if (candidate.dueDate) {
		const late = signedDays(candidate.dueDate, line.date);
		if (Math.abs(late) <= 5) return 15;
		return late > 0 ? -Math.min(20, Math.round(late / 6)) : 5;
	}
	return sinceInvoice <= 60 ? 10 : sinceInvoice <= 120 ? 0 : -10;
}

/** Likelihood of a candidate for a line, to order what is proposed: bigger is likelier */
export function matchScore(
	line: DatedAmount,
	candidate: Candidate,
	tied: { named: boolean; cited: boolean }
) {
	const difference = Math.abs(line.amountCents - candidate.amountCents);
	return (
		(difference === 0 ? 100 : 60 - difference * 2) +
		(tied.cited ? 60 : 0) +
		(tied.named ? 30 : 0) +
		dateScore(line, candidate)
	);
}

const explain = (line: DatedAmount & { label: string }, candidate: Candidate) => {
	const named = namedIn(line.label, candidate);
	const cited = cites(line.label, candidate.refs);
	return {
		named,
		cited,
		score: matchScore(line, candidate, { named, cited }),
		gap: dayGap(line.date, candidate.date),
		difference: line.amountCents - candidate.amountCents
	};
};

export function suggest(line: DatedAmount & { label: string }, candidates: Candidate[]) {
	return (
		candidates
			.filter((c) => plausible(line, c))
			.map((candidate) => ({ ...candidate, ...explain(line, candidate) }))
			// A different amount is only believable when the label names the supplier or the invoice
			.filter(
				(c) =>
					c.difference === 0 ||
					((c.named || c.cited) && Math.abs(c.difference) <= gapToleranceCents)
			)
			.sort((a, b) => b.score - a.score || a.gap - b.gap)
	);
}

/** Several invoices of a supplier named in the label that add up to the operation */
export function groupings(line: DatedAmount & { label: string }, candidates: Candidate[]) {
	const pool = candidates
		.filter(
			(c) =>
				plausible(line, c) &&
				isTied(line, c) &&
				Math.sign(c.amountCents) === Math.sign(line.amountCents)
		)
		.sort((a, b) => dayGap(line.date, a.date) - dayGap(line.date, b.date))
		.slice(0, 12);
	const found: { items: Candidate[]; difference: number }[] = [];
	const walk = (from: number, items: Candidate[], sum: number) => {
		const difference = line.amountCents - sum;
		if (items.length >= 2 && Math.abs(difference) <= gapToleranceCents) {
			found.push({ items, difference });
		}
		if (items.length === 4) return;
		for (let i = from; i < pool.length; i++) {
			walk(i + 1, [...items, pool[i]!], sum + pool[i]!.amountCents);
		}
	};
	walk(0, [], 0);
	return found
		.sort(
			(a, b) => Math.abs(a.difference) - Math.abs(b.difference) || a.items.length - b.items.length
		)
		.slice(0, 5);
}

/** Every candidate in the direction of the line, the likeliest first: for a choice made by hand */
export function rankCandidates(line: DatedAmount & { label: string }, candidates: Candidate[]) {
	return candidates
		.filter((c) => Math.sign(c.amountCents) === Math.sign(line.amountCents))
		.map((candidate) => ({ ...candidate, ...explain(line, candidate) }))
		.sort(
			(a, b) =>
				Number(b.cited) - Number(a.cited) ||
				Number(b.named) - Number(a.named) ||
				Math.abs(a.difference) - Math.abs(b.difference) ||
				a.gap - b.gap
		);
}

/** Bank operations of an expense, the likeliest first: the invoice number, the supplier, the date */
export function rankLines<Line extends DatedAmount & { label: string; reference?: string }>(
	expense: { name: string; refs: string[]; date: string },
	lines: Line[]
) {
	const tied = (line: Line) => ({
		cited: cites(`${line.label} ${line.reference ?? ''}`, expense.refs),
		named: mentions(line.label, expense.name)
	});
	return lines
		.map((line) => ({ line, ...tied(line), gap: dayGap(line.date, expense.date) }))
		.sort(
			(a, b) =>
				Number(b.cited) - Number(a.cited) || Number(b.named) - Number(a.named) || a.gap - b.gap
		)
		.map(({ line, cited, named }) => ({ ...line, cited, named }));
}

/** Why a candidate is proposed, in words, for the person who has to decide */
export function whyProposed(
	candidate: Candidate & { named?: boolean; cited?: boolean; difference?: number }
) {
	const reasons: string[] = [];
	if (candidate.difference === 0) reasons.push('même montant');
	if (candidate.cited) reasons.push('numéro de facture retrouvé dans le libellé');
	if (candidate.named) reasons.push('nom retrouvé dans le libellé');
	return reasons;
}

export interface Hint {
	kind: 'exact' | 'near' | 'group';
	text: string;
}

/** What the list says about an operation that something may settle */
export function hintFor(
	line: DatedAmount & { label: string },
	candidates: Candidate[]
): Hint | null {
	const [best] = suggest(line, candidates);
	if (best) {
		const kind = best.difference === 0 ? 'exact' : 'near';
		return { kind, text: best.name };
	}
	const [group] = groupings(line, candidates);
	return group ? { kind: 'group', text: group.items.map((item) => item.name).join(' + ') } : null;
}

/** Suggestions safe enough to be accepted in bulk: one tied candidate that no other line wants */
export function obviousMatches<Line extends DatedAmount & { id: number; label: string }>(
	lines: Line[],
	candidates: Candidate[],
	minScore?: number
) {
	const found = lines.flatMap((line) => {
		if (minScore !== undefined) {
			// A chosen threshold accepts the one best-scored candidate that reaches it, near amounts included
			const ranked = suggest(line, candidates);
			const top = ranked[0];
			if (!top || top.score < minScore || ranked[1]?.score === top.score) return [];
			return [{ lineId: line.id, key: top.key }];
		}
		const suggestions = suggest(line, candidates).filter((c) => c.difference === 0);
		let tied = suggestions.filter((c) => c.named || c.cited);
		// Without a name, a payment recorded on the same day is just as telling
		if (!tied.length) tied = suggestions.filter((c) => c.paid && c.gap <= 1);
		const top = Math.max(...tied.map((c) => c.score));
		const best = tied.filter((c) => c.score === top);
		return best.length === 1 ? [{ lineId: line.id, key: best[0]!.key }] : [];
	});
	return found.filter((match) => found.filter((m) => m.key === match.key).length === 1);
}

/** Accounts offered directly as the nature of an operation */
export const usualAccounts: Record<string, string> = {
	'53': 'Caisse : versement ou retrait d’espèces',
	'58': 'Virement entre mes comptes',
	'164': 'Emprunt : capital reçu ou remboursé',
	'6611': 'Emprunt : intérêts'
};

export interface TransferLine {
	id: number;
	accountId: number;
	date: string;
	amountCents: number;
}

/** A debit and a credit of the same amount on two accounts, a few days apart, are one transfer */
export function pairTransfers<T extends TransferLine>(lines: T[], maxDays = 2) {
	const credits = lines.filter((line) => line.amountCents > 0);
	const used = new Set<number>();
	const pairs: { debit: T; credit: T }[] = [];
	const debits = lines
		.filter((line) => line.amountCents < 0)
		.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
	for (const debit of debits) {
		const credit = credits
			.filter(
				(line) =>
					!used.has(line.id) &&
					line.accountId !== debit.accountId &&
					line.amountCents === -debit.amountCents &&
					dayGap(line.date, debit.date) <= maxDays
			)
			.sort((a, b) => dayGap(a.date, debit.date) - dayGap(b.date, debit.date) || a.id - b.id)[0];
		if (!credit) continue;
		used.add(credit.id);
		pairs.push({ debit, credit });
	}
	return pairs;
}
