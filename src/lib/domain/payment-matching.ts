import type { ReceiptMethodCode } from './sales-import';
import { solveJointly, type JointNeed, type JointNote, type JointOption } from './joint-matching';
import { settleVouchers } from './voucher-settlement';
import { publicHolidays } from './worktime';

export interface BankCredit {
	id: number;
	date: string;
	amountCents: number;
	label: string;
}

export interface OpenPayment {
	id: number;
	date: string;
	amountCents: number;
	method: ReceiptMethodCode;
	invoiceRef: string;
	/** How the sales tool says the card was taken (online, at the counter…); blank when it does not say */
	channel?: string;
}

export interface Remittance {
	method: ReceiptMethodCode;
	/** Number of payments the bank states, when it states one */
	count: number | null;
	/** The merchant contract printed on a card remittance, which the bank keeps per terminal or website */
	contract?: string | null;
	/** How many days before the bank line a payment may have been taken */
	daysBefore: number;
}

const yearDays = 365;
/** A card payment is sometimes keyed into the sales tool after the bank has already received its remittance */
const lateDays = 30;
/** A cheque kept a few days before being keyed in: the deposit is made the same week, the keying follows it */
const lateChequeDays = 15;
const lateAfter = (method: ReceiptMethodCode) =>
	method === 'CARD' ? lateDays : method === 'CHEQUE' ? lateChequeDays : 0;
const lastStep = 7;
/** The last level linked without asking */
const autoLevel = 3;
const contractPattern = /REMISE CB\s+(?!NB\d)([A-Z0-9]{5,})/i;
const range = (to: number) => Array.from({ length: to }, (_, index) => to - index);
const shownOptions = 8;
const maxPayments = 12;
/** How far a group may be from a remittance that nothing explains to be proposed */
export const nearMissCents = 100;

const rules: { pattern: RegExp; method: ReceiptMethodCode; daysBefore: number }[] = [
	{ pattern: /REMISE CB.*?NB0*(\d+)/i, method: 'CARD', daysBefore: 10 },
	{ pattern: /REMISE CB/i, method: 'CARD', daysBefore: 10 },
	{ pattern: /REM(?:ISE)? DE (\d+) CH[EÈ]Q/i, method: 'CHEQUE', daysBefore: 60 },
	{
		pattern: /\bANCV\b|CH[EÈ]QUES?[ -]VACANCES|DRFIP.*\b(?:BDR|ANCV)\b/i,
		method: 'HOLIDAY_VOUCHER',
		daysBefore: 365
	},
	{ pattern: /^VIR/i, method: 'TRANSFER', daysBefore: 60 }
];

export function classifyCredit(label: string): Remittance | null {
	for (const rule of rules) {
		const match = rule.pattern.exec(label);
		if (match) {
			return {
				method: rule.method,
				count: match[1] ? Number(match[1]) : null,
				contract: rule.method === 'CARD' ? (contractPattern.exec(label)?.[1] ?? null) : null,
				daysBefore: rule.daysBefore
			};
		}
	}
	return null;
}

/**
 * A bank that credits card remittances gross debits its commission apart, under the remittance's own reference
 * (`COM CB <contract> - NB0003/182587` for `REMISE CB <contract> - NB0003/182587`): the reference both carry
 */
export function commissionKey(label: string) {
	const match = /REMISE CB\s+([A-Z0-9]+)\s*-\s*(NB\d+\/\d+)/i.exec(label);
	return match ? `${match[1]} - ${match[2]}`.toUpperCase() : null;
}

/** Card commissions run from about 0.2 % to 0.6 % of a remittance: a shortfall in that range may be one */
export const looksLikeCommission = (gapCents: number, amountCents: number) =>
	gapCents < 0 && -gapCents >= amountCents * 0.002 && -gapCents <= amountCents * 0.006;

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

const normalise = (text: string) => text.replace(/[^A-Z0-9]/gi, '').toUpperCase();

/** Subsets of `count` payments adding up to `target`, found within a budget of steps */
export function subsetsWithSum(
	amounts: number[],
	count: number,
	target: number,
	limit = 6,
	budget = 400_000
) {
	const order = amounts.map((_, index) => index).sort((a, b) => amounts[b]! - amounts[a]!);
	const found: number[][] = [];
	let steps = 0;
	const walk = (from: number, left: number, remaining: number, chosen: number[]) => {
		if (found.length >= limit || steps++ > budget) return;
		if (remaining === 0) {
			if (left === 0) found.push([...chosen]);
			return;
		}
		if (order.length - from < remaining || left < 0) return;
		if (amounts[order[from]!]! * remaining < left) return;
		chosen.push(order[from]!);
		walk(from + 1, left - amounts[order[from]!]!, remaining - 1, chosen);
		chosen.pop();
		walk(from + 1, left, remaining, chosen);
	};
	walk(0, target, count, []);
	return found;
}

export interface Matching {
	auto: { creditId: number; paymentIds: number[]; commissionCents?: number }[];
	/** Several groups fit, or only one that a looser level found: a payment keyed in late, or long before */
	ambiguous: {
		creditId: number;
		reason: 'several' | 'late' | 'old';
		options: number[][];
		joint?: JointNote;
	}[];
	unmatched: number[];
	/** Card remittances that only add up together, to be confirmed by somebody: never linked automatically */
	clusters: Cluster[];
	/** Remittances nothing explains, with groups a few euros off: the gap is the bank amount less the payments */
	nearMisses: {
		creditId: number;
		/** Found only among payments keyed in after the remittance */
		late: boolean;
		options: { paymentIds: number[]; gapCents: number }[];
		joint?: JointNote;
	}[];
}

/** Why somebody links remittances together: kept in the activity log, with who did it and when */
export const clusterReasons = {
	SPLIT: 'Une vente réglée en plusieurs transactions (deux cartes, deux terminaux)',
	AMOUNT: 'Un montant saisi autrement dans l’outil de vente qu’au terminal',
	OTHER: 'Autre raison, vérifiée sur les tickets du terminal'
} as const;

export type ClusterReason = keyof typeof clusterReasons;

export interface Cluster {
	/** In date order: the payments are linked to the first one */
	creditIds: [number, number];
	paymentIds: number[];
	/** The payment spread over both remittances, and how much of it each one received */
	split: { paymentId: number; firstCents: number; secondCents: number };
	/** Found only once payments keyed in after the remittances are allowed */
	late: boolean;
	joint?: JointNote;
}

const clusterPayments = 12;
/** A sale paid in several transactions is paid at the counter in one go: its remittances follow each other */
const clusterSpanDays = 3;
const clusterBudget = 200_000;

interface Pending {
	credit: BankCredit;
	remittance: Remittance;
}

/** Every way to take `size` of the payments, by payment, while the budget lasts */
function* combinations(
	pool: OpenPayment[],
	size: number,
	budget: { steps: number }
): Generator<OpenPayment[]> {
	const chosen: OpenPayment[] = [];
	function* walk(from: number): Generator<OpenPayment[]> {
		if (budget.steps-- <= 0) return;
		if (chosen.length === size) {
			yield [...chosen];
			return;
		}
		for (let index = from; index <= pool.length - (size - chosen.length); index++) {
			chosen.push(pool[index]!);
			yield* walk(index + 1);
			chosen.pop();
		}
	}
	yield* walk(0);
}

const total = (payments: OpenPayment[]) =>
	payments.reduce((sum, payment) => sum + payment.amountCents, 0);

/**
 * A sale recorded as one payment in the sales tool can have been paid in two card transactions that the bank
 * remitted apart (two cards, two terminals). Two remittances that found nothing alone are then proposed together
 * when one payment, and one only, is split between them and the others fill each one exactly: as many payments
 * as its stated transactions, the shared one counting in both, each payment near the remittance it is in.
 * The proposal is made only when it is the single way to explain both totals; somebody confirms it.
 */
export function findClusters(
	pending: Pending[],
	payments: OpenPayment[],
	affinity: Affinity | null,
	lateSearch = true
): Cluster[] {
	const found = clustersWithin(pending, payments, affinity, 1, false);
	if (!lateSearch) return found;
	// The sales tool may record a payment some days after it was taken: what the usual delay leaves is read again
	const grouped = new Set(
		found.flatMap((cluster) => [...cluster.creditIds, ...cluster.paymentIds])
	);
	const late = clustersWithin(
		pending.filter(({ credit }) => !grouped.has(credit.id)),
		payments.filter((payment) => !grouped.has(payment.id)),
		affinity,
		lateDays,
		true
	);
	return [...found, ...late];
}

function clustersWithin(
	pending: Pending[],
	payments: OpenPayment[],
	affinity: Affinity | null,
	daysAfter: number,
	late: boolean
): Cluster[] {
	const cards = pending
		.filter(({ remittance }) => remittance.method === 'CARD' && remittance.count)
		.sort((a, b) => a.credit.date.localeCompare(b.credit.date) || a.credit.id - b.credit.id);
	const loose = payments.filter((payment) => payment.method === 'CARD');
	const near = (item: Pending, payment: OpenPayment) => {
		const day = dayNumber(item.credit.date);
		const paid = dayNumber(payment.date);
		return paid >= day - item.remittance.daysBefore && paid <= day + daysAfter;
	};
	const bound = (item: Pending) =>
		item.remittance.contract ? affinity?.get(item.remittance.contract) : undefined;
	const proposed: Cluster[] = [];
	for (let i = 0; i < cards.length; i++) {
		for (let j = i + 1; j < cards.length; j++) {
			const first = cards[i]!;
			const second = cards[j]!;
			if (dayNumber(second.credit.date) - dayNumber(first.credit.date) > clusterSpanDays) break;
			const [one, two] = [bound(first), bound(second)];
			if (one && two && one !== two) continue;
			const channel = one ?? two;
			const fits = (payment: OpenPayment) =>
				!channel || !payment.channel || payment.channel === channel;
			const pool = loose.filter(
				(payment) => fits(payment) && (near(first, payment) || near(second, payment))
			);
			const [n1, n2] = [first.remittance.count!, second.remittance.count!];
			if (n1 + n2 - 1 > clusterPayments || pool.length < n1 + n2 - 1) continue;
			const [r1, r2] = [first.credit.amountCents, second.credit.amountCents];
			const budget = { steps: clusterBudget };
			const found = new Map<string, Cluster>();
			for (const shared of pool) {
				const own = (item: Pending) =>
					pool.filter((payment) => payment !== shared && near(item, payment));
				for (const part of combinations(own(first), n1 - 1, budget)) {
					const kept = r1 - total(part);
					if (kept <= 0 || kept >= shared.amountCents) continue;
					const rest = own(second).filter((payment) => !part.includes(payment));
					for (const other of combinations(rest, n2 - 1, budget)) {
						if (total(other) + shared.amountCents - kept !== r2) continue;
						const amounts = (items: OpenPayment[]) =>
							items
								.map((payment) => payment.amountCents)
								.sort((a, b) => a - b)
								.join(',');
						const key = `${shared.amountCents}|${amounts(part)}|${amounts(other)}`;
						if (!found.has(key))
							found.set(key, {
								creditIds: [first.credit.id, second.credit.id],
								paymentIds: [shared, ...part, ...other].map((payment) => payment.id),
								split: {
									paymentId: shared.id,
									firstCents: kept,
									secondCents: shared.amountCents - kept
								},
								late
							});
					}
				}
			}
			if (budget.steps <= 0 || found.size !== 1) continue;
			const [cluster] = found.values();
			// Payments that already make one of the totals settle it alone: no split is needed to explain them
			const chosen = pool.filter((payment) => cluster!.paymentIds.includes(payment.id));
			const sums = new Set([0]);
			for (const payment of chosen) {
				for (const sum of [...sums]) sums.add(sum + payment.amountCents);
			}
			if (sums.has(r1) || sums.has(r2)) continue;
			proposed.push(cluster!);
		}
	}
	// A remittance or a payment that two groups claim is left for somebody to sort out
	return proposed.filter(
		(cluster) =>
			!proposed.some(
				(other) =>
					other !== cluster &&
					(other.creditIds.some((id) => cluster.creditIds.includes(id)) ||
						other.paymentIds.some((id) => cluster.paymentIds.includes(id)))
			)
	);
}

interface Kind {
	key: string;
	amountCents: number;
	channel: string;
	/** Oldest first: banks remit what was taken first */
	members: OpenPayment[];
}

type Choice = [kind: Kind, count: number][];

/** Payments of the same amount and method are interchangeable: only how many of each counts */
function kindsOf(payments: OpenPayment[]) {
	const kinds = new Map<string, Kind>();
	for (const payment of [...payments].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
		const channel = payment.method === 'CARD' ? (payment.channel ?? '') : '';
		const key = `${payment.method}|${payment.amountCents}|${payment.method === 'TRANSFER' ? payment.invoiceRef : ''}|${channel}`;
		const kind = kinds.get(key) ?? { key, amountCents: payment.amountCents, channel, members: [] };
		kind.members.push(payment);
		kinds.set(key, kind);
	}
	return [...kinds.values()];
}

type FirstOf = (kind: Kind) => OpenPayment;

/** 0 is a Sunday: day 0 of the count, 1 January 1970, was a Thursday */
const weekday = (day: number) => (day + 4) % 7;
const holidays = new Map<number, Set<string>>();
/** Banks credit no remittance on a public holiday (measured on the statements; Good Friday is credited) */
const holiday = (day: number) => {
	const date = new Date(day * 86_400_000).toISOString().slice(0, 10);
	const year = Number(date.slice(0, 4));
	if (!holidays.has(year)) holidays.set(year, new Set(publicHolidays(year).keys()));
	return holidays.get(year)!.has(date);
};
const openDay = (day: number) => weekday(day) !== 0 && weekday(day) !== 6 && !holiday(day);

/**
 * How unlikely it is that a payment of `date` is in the bank line of `day`: a terminal remits the day's takings and
 * the bank credits them the next working day, so a payment of the working day before costs nothing, each further
 * working day costs, and a payment keyed in after the remittance costs most
 */
const lagOf = (day: number, date: string) => {
	const paid = dayNumber(date);
	const delay = day - paid;
	if (delay < -1) return 20 - delay;
	if (delay <= 0) return 3;
	let open = 0;
	for (let next = paid + 1; next <= day; next++) if (openDay(next)) open++;
	return 2 * Math.max(0, open - 1);
};

const ageOf = (choice: Choice, day: number, firstOf: FirstOf) =>
	choice.reduce((total, [kind, count]) => total + count * lagOf(day, firstOf(kind).date), 0);

/** Among several groups, the one closest to the bank line, counted in working days, is the likeliest */
const nearestFirst = (choices: Choice[], day: number, firstOf: FirstOf) =>
	[...choices].sort((a, b) => ageOf(a, day, firstOf) - ageOf(b, day, firstOf));

function choicesFor(
	pool: Kind[],
	free: (kind: Kind) => number,
	count: number,
	target: number,
	limit = 40,
	budget = 300_000,
	tolerance = 0
) {
	const kinds = [...pool].sort((a, b) => b.amountCents - a.amountCents);
	const found: Choice[] = [];
	let steps = 0;
	const walk = (from: number, left: number, remaining: number, chosen: Choice) => {
		if (found.length >= limit || steps++ > budget) return;
		if (remaining === 0) {
			if (tolerance ? left !== 0 && Math.abs(left) <= tolerance : left === 0)
				found.push([...chosen]);
			return;
		}
		const kind = kinds[from];
		if (!kind || left < -tolerance) return;
		if (kind.amountCents * remaining < left - tolerance) return;
		for (let take = Math.min(free(kind), remaining); take >= 0; take--) {
			if (take) chosen.push([kind, take]);
			walk(from + 1, left - take * kind.amountCents, remaining - take, chosen);
			if (take) chosen.pop();
		}
	};
	walk(0, target, count, []);
	return found;
}

/** A merchant contract bound to the one channel its remittances carry, learned from what is already certain */
type Affinity = Map<string, string>;

const minimumSamples = 5;
const minimumShare = 0.8;

function learnAffinity(
	certain: Matching['auto'],
	credits: BankCredit[],
	payments: OpenPayment[]
): Affinity {
	const contract = new Map(
		credits.map((credit) => [credit.id, classifyCredit(credit.label)?.contract])
	);
	const channel = new Map(payments.map((payment) => [payment.id, payment.channel ?? '']));
	const counts = new Map<string, Map<string, number>>();
	for (const { creditId, paymentIds } of certain) {
		const key = contract.get(creditId);
		if (!key) continue;
		for (const id of paymentIds) {
			const name = channel.get(id);
			if (!name) continue;
			const row = counts.get(key) ?? new Map<string, number>();
			row.set(name, (row.get(name) ?? 0) + 1);
			counts.set(key, row);
		}
	}
	const affinity: Affinity = new Map();
	for (const [key, row] of counts) {
		const total = [...row.values()].reduce((sum, value) => sum + value, 0);
		const [name, most] = [...row].sort((a, b) => b[1] - a[1])[0]!;
		if (total >= minimumSamples && most / total >= minimumShare) affinity.set(key, name);
	}
	return affinity;
}

/**
 * Links the bank lines whose payments can only be one group, then the others around them.
 * Card remittances are first read on what is certain to learn which channel each merchant contract carries
 * (a website and a terminal have their own); a payment of another channel is then kept away from it.
 */
export function matchCredits(
	credits: BankCredit[],
	payments: OpenPayment[],
	oldestFirst = false,
	tolerance = nearMissCents,
	lateSearch = true
): Matching {
	if (!payments.some((payment) => payment.channel))
		return run(credits, payments, oldestFirst, null, lastStep, tolerance, lateSearch);
	const certain = run(credits, payments, false, new Map(), 0);
	const affinity = learnAffinity(certain.auto, credits, payments);
	return run(credits, payments, oldestFirst, affinity, lastStep, tolerance, lateSearch);
}

function run(
	credits: BankCredit[],
	payments: OpenPayment[],
	oldestFirst: boolean,
	affinity: Affinity | null,
	cap = lastStep,
	tolerance = 0,
	lateSearch = false
): Matching {
	// In date order whatever order the lines came in, so that the same lines always give the same links
	const queue = [...credits]
		.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
		.map((credit) => ({ credit, remittance: classifyCredit(credit.label) }))
		.filter(
			(item): item is { credit: BankCredit; remittance: Remittance } =>
				item.remittance !== null && item.remittance.method !== 'HOLIDAY_VOUCHER'
		);
	const kinds = kindsOf(payments);
	// Payments of one kind are interchangeable only inside the dates the bank line can cover:
	// a remittance never holds a payment taken after it, nor one older than the delay searched
	const used = new Set<number>();
	let reach = { from: -Infinity, to: Infinity, day: 0 };
	const within = (kind: Kind) =>
		kind.members.filter(
			(payment) =>
				!used.has(payment.id) &&
				dayNumber(payment.date) >= reach.from &&
				dayNumber(payment.date) <= reach.to
		);
	// Among interchangeable payments, the likeliest for this bank line first
	const available = (kind: Kind) =>
		within(kind).sort(
			(a, b) =>
				lagOf(reach.day, a.date) - lagOf(reach.day, b.date) ||
				a.date.localeCompare(b.date) ||
				a.id - b.id
		);
	const free = (kind: Kind) => within(kind).length;
	// Once the channel has kept the wrong payments away, payments of one amount are interchangeable whatever their
	// channel: one kind, so that two equal groups do not count as two choices
	const mergedKinds = new Map<string, Kind>();
	const mergeChannels = (pool: Kind[]) => {
		const byAmount = new Map<string, Kind[]>();
		for (const kind of pool) {
			const key = kind.key.split('|').slice(0, 3).join('|');
			byAmount.set(key, [...(byAmount.get(key) ?? []), kind]);
		}
		return [...byAmount.values()].map((group) => {
			if (group.length === 1) return group[0]!;
			const key = group.map((kind) => kind.key).join('+');
			let merged = mergedKinds.get(key);
			if (!merged) {
				merged = {
					key,
					amountCents: group[0]!.amountCents,
					channel: '',
					members: group
						.flatMap((kind) => kind.members)
						.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
				};
				mergedKinds.set(key, merged);
			}
			return merged;
		});
	};
	const firstOf: FirstOf = (kind) => available(kind)[0]!;

	const optionsWithin = (
		credit: BankCredit,
		remittance: Remittance,
		daysBefore: number,
		daysAfter: number,
		counts: number[]
	) => {
		const day = dayNumber(credit.date);
		reach = { from: day - daysBefore, to: day + daysAfter, day };
		const bound = remittance.contract ? affinity?.get(remittance.contract) : undefined;
		const pool = mergeChannels(
			kinds.filter(
				(kind) =>
					kind.members[0]!.method === remittance.method &&
					free(kind) > 0 &&
					(!bound || !kind.channel || kind.channel === bound)
			)
		);
		if (remittance.method === 'TRANSFER') {
			const label = normalise(credit.label);
			const sameAmount = pool.filter((kind) => kind.amountCents === credit.amountCents);
			const cited = sameAmount.filter((kind) => {
				const reference = kind.members[0]!.invoiceRef;
				return reference && label.includes(normalise(reference));
			});
			return (cited.length ? cited : sameAmount)
				.filter((kind) => free(kind) > 0)
				.map((kind): Choice => [[kind, 1]]);
		}
		return counts.flatMap((count) => choicesFor(pool, free, count, credit.amountCents));
	};

	// Levels, from the strictest. The bank counts card transactions, the sales tool counts payments:
	// somebody who pays with two cards is one payment and two transactions, so a remittance holds
	// the stated number of payments or fewer, never more. Cheques and transfers cannot be split.
	// Levels go by pairs, the stated number then fewer: 0 the working day before (no fewer: see below) (a terminal remits the day's
	// takings), 2-3 the usual delay, 4-5 a payment keyed in after the remittance (cards only), 6-7 long delays.
	// A level is only searched when the ones before it found nothing for this bank line. Only the first two pairs
	// are linked automatically: an exact total proves little beyond them, so the others are only proposed.
	const lastLevel = cap;
	const countsAt = (remittance: Remittance, level: number) => {
		const stated = remittance.count;
		const exact = level % 2 === 0;
		// A split payment is rare: the exact number over the usual delay comes before fewer the day before
		if (level === 1) return [];
		if (!stated) return exact ? [1, 2, 3] : level === lastStep ? range(maxPayments) : [];
		if (exact) return [stated];
		return remittance.method === 'CARD' ? range(stated - 1) : [];
	};
	const optionsAt = (credit: BankCredit, remittance: Remittance, level: number) => {
		const counts = countsAt(remittance, level);
		if (!counts.length && remittance.method !== 'TRANSFER') return [];
		const step = level >> 1;
		const late = lateAfter(remittance.method);
		if (step === 0) {
			const day = dayNumber(credit.date);
			let back = 1;
			while (!openDay(day - back) && back < remittance.daysBefore) back++;
			return optionsWithin(credit, remittance, Math.min(back, remittance.daysBefore), 1, counts);
		}
		if (step === 1) return optionsWithin(credit, remittance, remittance.daysBefore, 1, counts);
		if (step === 2) {
			return late ? optionsWithin(credit, remittance, remittance.daysBefore, late, counts) : [];
		}
		for (const days of [Math.max(remittance.daysBefore, 60), yearDays]) {
			const found = optionsWithin(credit, remittance, days, Math.max(late, 1), counts);
			if (found.length) return found;
		}
		return [];
	};
	const optionsUpTo = (credit: BankCredit, remittance: Remittance, upTo = lastLevel) => {
		for (let level = 0; level <= upTo; level++) {
			if (remittance.method === 'TRANSFER' && level % 2 === 1) continue;
			const found = optionsAt(credit, remittance, level);
			if (found.length)
				return { level, found: nearestFirst(found, dayNumber(credit.date), firstOf) };
		}
		return { level: -1, found: [] };
	};
	const options = (credit: BankCredit, remittance: Remittance, upTo = lastLevel) =>
		optionsUpTo(credit, remittance, upTo).found;

	const take = (choice: Choice) => {
		const ids: number[] = [];
		for (const [kind, count] of choice) {
			const taken = available(kind)
				.slice(0, count)
				.map((payment) => payment.id);
			ids.push(...taken);
			for (const id of taken) used.add(id);
		}
		return ids;
	};

	const auto: Matching['auto'] = [];
	const done = new Set<number>();
	const chronological = [...queue].sort(
		(a, b) => a.credit.date.localeCompare(b.credit.date) || a.credit.id - b.credit.id
	);
	// Everything that is certain at one level is settled before a looser level is allowed to take anything
	const settleUnique = (level: number) => {
		let progress = true;
		while (progress) {
			progress = false;
			for (const { credit, remittance } of queue) {
				if (done.has(credit.id)) continue;
				const feasible = options(credit, remittance, level);
				if (feasible.length !== 1) continue;
				auto.push({ creditId: credit.id, paymentIds: take(feasible[0]!) });
				done.add(credit.id);
				progress = true;
			}
		}
	};
	const picked = (choice: Choice) =>
		choice.flatMap(([kind, count]) => available(kind).slice(0, count));
	// The likeliest group: the most payments (a split payment is the exception), then the fewest days
	// (a remittance is a day's takings), then the closest in working days
	const settleLikeliest = (level: number) => {
		for (const { credit, remittance } of chronological) {
			if (done.has(credit.id)) continue;
			const feasible = options(credit, remittance, level);
			if (!feasible.length) continue;
			const day = dayNumber(credit.date);
			// Remittances of the same days share the same takings: a group that leaves one of them without any
			// possible group is unlikely
			const siblings = chronological.filter(
				(other) =>
					other.credit.id !== credit.id &&
					!done.has(other.credit.id) &&
					other.remittance.method === remittance.method &&
					Math.abs(dayNumber(other.credit.date) - day) <= 1 &&
					options(other.credit, other.remittance, level).length > 0
			);
			// Searching for the others moved the dates in reach: back to this bank line
			options(credit, remittance, level);
			const starved = (chosen: OpenPayment[]) => {
				if (!siblings.length) return 0;
				chosen.forEach((payment) => used.add(payment.id));
				const left = siblings.filter(
					(other) => !options(other.credit, other.remittance, level).length
				).length;
				chosen.forEach((payment) => used.delete(payment.id));
				return left;
			};
			const score = (choice: Choice) => {
				const chosen = picked(choice);
				const lost = starved(chosen);
				options(credit, remittance, level);
				return [
					lost,
					-chosen.length,
					new Set(chosen.map((payment) => payment.date)).size,
					chosen.reduce((total, payment) => total + lagOf(day, payment.date), 0)
				];
			};
			const scored = feasible.map((choice) => ({ choice, score: score(choice) }));
			const best = scored.reduce((winner, item) => {
				for (let index = 0; index < item.score.length; index++) {
					if (item.score[index] !== winner.score[index]) {
						return item.score[index]! < winner.score[index]! ? item : winner;
					}
				}
				return winner;
			});
			auto.push({ creditId: credit.id, paymentIds: take(best.choice) });
			done.add(credit.id);
			settleUnique(level);
		}
	};
	for (let level = 0; level <= Math.min(lastLevel, autoLevel); level++) {
		settleUnique(level);
		if (oldestFirst) settleLikeliest(level);
	}
	let ambiguous: Matching['ambiguous'] = [];
	const unmatched: number[] = [];
	// Every option of every remittance left, read together once all are known: see solveJointly
	const jointOptions: JointOption[] = [];
	const register = (creditIds: number[], needs: JointNeed[]) =>
		jointOptions.push({ creditIds, needs }) - 1;
	const needsOf = (choice: Choice): JointNeed[] =>
		choice.map(([kind, count]) => ({
			pool: available(kind).map((payment) => payment.id),
			count
		}));
	const allOptions = new Map<number, { ids: number[]; at: number }[]>();
	const strict = new Set<number>();
	const offered = new Set<number>();
	for (const { credit, remittance } of queue) {
		if (done.has(credit.id)) continue;
		const near = options(credit, remittance, Math.min(lastLevel, autoLevel));
		if (near.length) strict.add(credit.id);
		for (const choice of near.slice(0, shownOptions))
			picked(choice).forEach((payment) => offered.add(payment.id));
	}
	for (const { credit, remittance } of queue) {
		if (done.has(credit.id)) continue;
		const { level, found: feasible } = optionsUpTo(credit, remittance);
		if (!feasible.length) {
			unmatched.push(credit.id);
			continue;
		}
		const all = feasible.map((choice) => ({
			ids: picked(choice).map((payment) => payment.id),
			at: register([credit.id], needsOf(choice))
		}));
		allOptions.set(credit.id, all);
		ambiguous.push({
			creditId: credit.id,
			reason: level <= autoLevel ? 'several' : level >> 1 === 2 ? 'late' : 'old',
			options: all.slice(0, shownOptions).map((option) => option.ids)
		});
	}
	// Groups are sought among what the automatic levels leave: a payment only a looser level would place is free
	const clusters =
		cap === lastStep
			? findClusters(
					queue.filter(({ credit }) => !done.has(credit.id) && !strict.has(credit.id)),
					payments.filter((payment) => !used.has(payment.id) && !offered.has(payment.id)),
					affinity,
					lateSearch
				)
			: [];

	// A remittance that nothing explains may hold a payment keyed in at a slightly different amount: groups a few
	// euros off are proposed, among the payments nothing else claims, within the usual delay and the stated count;
	// for a card, when that finds nothing, among payments of one day keyed in up to a month after it
	let nearMisses: Matching['nearMisses'] = [];
	const allNear = new Map<number, { paymentIds: number[]; gapCents: number; at: number }[]>();
	if (cap === lastStep && tolerance > 0) {
		const grouped = new Set(clusters.flatMap((cluster) => cluster.creditIds));
		clusters.forEach((cluster) => cluster.paymentIds.forEach((id) => used.add(id)));
		offered.forEach((id) => used.add(id));
		for (const { credit, remittance } of queue) {
			if (done.has(credit.id) || strict.has(credit.id) || grouped.has(credit.id)) continue;
			if (remittance.method !== 'CARD' && remittance.method !== 'CHEQUE') continue;
			const day = dayNumber(credit.date);
			const bound = remittance.contract ? affinity?.get(remittance.contract) : undefined;
			const counts = remittance.count ? [remittance.count] : [1, 2, 3];
			const search = (daysAfter: number) => {
				reach = { from: day - remittance.daysBefore, to: day + daysAfter, day };
				const pool = mergeChannels(
					kinds.filter(
						(kind) =>
							kind.members[0]!.method === remittance.method &&
							free(kind) > 0 &&
							(!bound || !kind.channel || kind.channel === bound)
					)
				);
				return counts.flatMap((count) =>
					choicesFor(pool, free, count, credit.amountCents, 40, 300_000, tolerance)
				);
			};
			let found = search(1);
			const late = !found.length && lateSearch && lateAfter(remittance.method) > 0;
			// The sales of a day are keyed in together: a late group of several dates is mostly chance (measured)
			if (late) {
				found = search(lateAfter(remittance.method)).filter(
					(choice) => new Set(picked(choice).map((payment) => payment.date)).size === 1
				);
			}
			if (!found.length) continue;
			const needs = new Map(found.map((choice) => [choice, needsOf(choice)]));
			const gapOf = (choice: Choice) =>
				credit.amountCents -
				choice.reduce((sum, [kind, count]) => sum + kind.amountCents * count, 0);
			const ordered = [...found].sort(
				(a, b) =>
					Math.abs(gapOf(a)) - Math.abs(gapOf(b)) || ageOf(a, day, firstOf) - ageOf(b, day, firstOf)
			);
			const all = ordered.map((choice) => ({
				paymentIds: picked(choice).map((payment) => payment.id),
				gapCents: gapOf(choice),
				at: register([credit.id], needs.get(choice)!)
			}));
			allNear.set(credit.id, all);
			nearMisses.push({
				creditId: credit.id,
				late,
				options: all.slice(0, shownOptions).map(({ paymentIds, gapCents }) => ({
					paymentIds,
					gapCents
				}))
			});
		}
	}

	let proposedClusters = clusters;
	if (cap === lastStep) {
		const clusterAt = clusters.map((cluster) =>
			register(
				[...cluster.creditIds],
				cluster.paymentIds.map((id) => ({ pool: [id], count: 1 }))
			)
		);
		const { kept, assigned, notes } = solveJointly(jointOptions);
		const note = (...creditIds: number[]) => {
			const found = creditIds.map((id) => notes.get(id)).filter((item) => item !== undefined);
			const ids = (list: number[]) => [...new Set(list)].sort((a, b) => a - b);
			const together = ids(found.flatMap((item) => item.together));
			const rivals = ids(found.flatMap((item) => item.rivals)).filter(
				(id) => !creditIds.includes(id)
			);
			return together.length || rivals.length ? { joint: { together, rivals } } : {};
		};
		// A remittance keeps its options when reading them together leaves none: what explains it instead (a group)
		// may not be shown yet, and a remittance must never vanish from every list
		const left = <T extends { at: number }>(all: T[]) => {
			const remaining = all.filter((option) => kept[option.at]);
			return remaining.length ? remaining : all;
		};
		ambiguous = ambiguous.map((item) => {
			const options = left(allOptions.get(item.creditId)!)
				.slice(0, shownOptions)
				.map((option) => assigned.get(option.at) ?? option.ids);
			return { ...item, options, ...note(item.creditId) };
		});
		nearMisses = nearMisses.map((item) => {
			const options = left(allNear.get(item.creditId)!)
				.slice(0, shownOptions)
				.map((option) => ({
					paymentIds: assigned.get(option.at) ?? option.paymentIds,
					gapCents: option.gapCents
				}));
			return { ...item, options, ...note(item.creditId) };
		});
		proposedClusters = clusters
			.filter((_, index) => kept[clusterAt[index]!])
			.map((cluster) => ({ ...cluster, ...note(...cluster.creditIds) }));
	}

	const spent = new Set<number>();
	const vouchers = payments
		.filter((payment) => payment.method === 'HOLIDAY_VOUCHER')
		.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
	const issuerCredits = credits
		.filter((credit) => classifyCredit(credit.label)?.method === 'HOLIDAY_VOUCHER')
		.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
	for (const credit of issuerCredits) {
		const settled = settleVouchers(
			credit.amountCents,
			vouchers.filter((voucher) => voucher.date <= credit.date && !spent.has(voucher.id))
		);
		if (!settled) {
			unmatched.push(credit.id);
			continue;
		}
		settled.paymentIds.forEach((id) => spent.add(id));
		auto.push({ creditId: credit.id, ...settled });
	}
	return { auto, ambiguous, unmatched, clusters: proposedClusters, nearMisses };
}

export interface BookedCredit extends BankCredit {
	reference: string;
	/** Booked from the statement, or set aside: an ignored line has no entry to cancel */
	posted: boolean;
}

export interface NamedPayment extends OpenPayment {
	customer: string;
}

const words = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toUpperCase()
		.split(/[^A-Z0-9]+/)
		.filter((word) => word.length > 1);

/**
 * A transfer of the statement that was booked (by a rule or by hand) or ignored, and that an imported payment
 * also records, a refund as well as a receipt. Booked, the amount is counted twice; ignored, the payment is
 * wrongly reported as missing from the bank. Only transfers are proposed, and only when the name of the customer
 * is on the bank line, because an amount alone says too little.
 */
export function bookedTwice(credits: BookedCredit[], payments: NamedPayment[]) {
	const pairs: { credit: BookedCredit; payment: NamedPayment }[] = [];
	for (const credit of credits) {
		const day = dayNumber(credit.date);
		const text = new Set(words(`${credit.label} ${credit.reference}`));
		const found = payments.filter((payment) => {
			if (payment.method !== 'TRANSFER' || payment.amountCents !== credit.amountCents) return false;
			const age = day - dayNumber(payment.date);
			if (age < -1 || age > 60) return false;
			const name = words(payment.customer);
			return name.length > 0 && name.every((word) => text.has(word));
		});
		if (found.length === 1) pairs.push({ credit, payment: found[0]! });
	}
	const taken = new Map<number, number>();
	for (const { payment } of pairs) taken.set(payment.id, (taken.get(payment.id) ?? 0) + 1);
	return pairs.filter(({ payment }) => taken.get(payment.id) === 1);
}
