import type { ReceiptMethodCode } from './sales-import';
import { settleVouchers } from './voucher-settlement';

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
}

export interface Remittance {
	method: ReceiptMethodCode;
	/** Number of payments the bank states, when it states one */
	count: number | null;
	/** How many days before the bank line a payment may have been taken */
	daysBefore: number;
}

const yearDays = 365;
const shownOptions = 8;
const maxPayments = 12;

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
				daysBefore: rule.daysBefore
			};
		}
	}
	return null;
}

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
	ambiguous: { creditId: number; options: number[][] }[];
	unmatched: number[];
}

interface Kind {
	key: string;
	amountCents: number;
	/** Oldest first: banks remit what was taken first */
	members: OpenPayment[];
}

type Choice = [kind: Kind, count: number][];

/** Payments of the same amount and method are interchangeable: only how many of each counts */
function kindsOf(payments: OpenPayment[]) {
	const kinds = new Map<string, Kind>();
	for (const payment of [...payments].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
		const key = `${payment.method}|${payment.amountCents}|${payment.method === 'TRANSFER' ? payment.invoiceRef : ''}`;
		const kind = kinds.get(key) ?? { key, amountCents: payment.amountCents, members: [] };
		kind.members.push(payment);
		kinds.set(key, kind);
	}
	return [...kinds.values()];
}

type FirstOf = (kind: Kind) => OpenPayment;

const ageOf = (choice: Choice, day: number, firstOf: FirstOf) =>
	choice.reduce((total, [kind, count]) => total + count * (day - dayNumber(firstOf(kind).date)), 0);

/** Among several groups, the one taken most recently is the likeliest */
const nearestFirst = (choices: Choice[], day: number, firstOf: FirstOf) =>
	[...choices].sort((a, b) => ageOf(a, day, firstOf) - ageOf(b, day, firstOf));

function choicesFor(
	pool: Kind[],
	free: (kind: Kind) => number,
	count: number,
	target: number,
	limit = 40,
	budget = 300_000
) {
	const kinds = [...pool].sort((a, b) => b.amountCents - a.amountCents);
	const found: Choice[] = [];
	let steps = 0;
	const walk = (from: number, left: number, remaining: number, chosen: Choice) => {
		if (found.length >= limit || steps++ > budget) return;
		if (remaining === 0) {
			if (left === 0) found.push([...chosen]);
			return;
		}
		const kind = kinds[from];
		if (!kind || left < 0) return;
		if (kind.amountCents * remaining < left) return;
		for (let take = Math.min(free(kind), remaining); take >= 0; take--) {
			if (take) chosen.push([kind, take]);
			walk(from + 1, left - take * kind.amountCents, remaining - take, chosen);
			if (take) chosen.pop();
		}
	};
	walk(0, target, count, []);
	return found;
}

/** Links the bank lines whose payments can only be one group, then the others around them */
export function matchCredits(
	credits: BankCredit[],
	payments: OpenPayment[],
	oldestFirst = false
): Matching {
	const queue = credits
		.map((credit) => ({ credit, remittance: classifyCredit(credit.label) }))
		.filter(
			(item): item is { credit: BankCredit; remittance: Remittance } =>
				item.remittance !== null && item.remittance.method !== 'HOLIDAY_VOUCHER'
		);
	const kinds = kindsOf(payments);
	// Payments of one kind are interchangeable only inside the dates the bank line can cover:
	// a remittance never holds a payment taken after it, nor one older than the delay searched
	const used = new Set<number>();
	let reach = { from: -Infinity, to: Infinity };
	const available = (kind: Kind) =>
		kind.members.filter(
			(payment) =>
				!used.has(payment.id) &&
				dayNumber(payment.date) >= reach.from &&
				dayNumber(payment.date) <= reach.to
		);
	const free = (kind: Kind) => available(kind).length;
	const firstOf: FirstOf = (kind) => available(kind)[0]!;

	const optionsWithin = (
		credit: BankCredit,
		remittance: Remittance,
		daysBefore: number,
		anyCount = false
	) => {
		const day = dayNumber(credit.date);
		reach = { from: day - daysBefore, to: day + 1 };
		const pool = kinds.filter(
			(kind) => kind.members[0]!.method === remittance.method && free(kind) > 0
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
		const counts = anyCount
			? Array.from({ length: maxPayments }, (_, index) => index + 1)
			: remittance.count
				? [remittance.count]
				: [1, 2, 3];
		return counts.flatMap((count) => choicesFor(pool, free, count, credit.amountCents));
	};

	// Three levels, from the strictest: the usual delay and the stated number of payments, then
	// the longer delays with that number, then any number. A level is only searched when the ones
	// before it found nothing for this bank line.
	const lastLevel = 2;
	const optionsAt = (credit: BankCredit, remittance: Remittance, level: number) => {
		if (level === 0) return optionsWithin(credit, remittance, remittance.daysBefore);
		for (const days of [Math.max(remittance.daysBefore, 60), yearDays]) {
			const found = optionsWithin(credit, remittance, days, level === 2);
			if (found.length) return found;
		}
		return [];
	};
	const options = (credit: BankCredit, remittance: Remittance, upTo = lastLevel) => {
		for (let level = 0; level <= upTo; level++) {
			const found = optionsAt(credit, remittance, level);
			if (found.length) return nearestFirst(found, dayNumber(credit.date), firstOf);
		}
		return [];
	};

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
	const settleOldest = (level: number) => {
		for (const { credit, remittance } of chronological) {
			if (done.has(credit.id)) continue;
			const feasible = options(credit, remittance, level);
			if (!feasible.length) continue;
			const oldest = feasible.reduce((best, choice) =>
				ageOf(choice, dayNumber(credit.date), firstOf) >
				ageOf(best, dayNumber(credit.date), firstOf)
					? choice
					: best
			);
			auto.push({ creditId: credit.id, paymentIds: take(oldest) });
			done.add(credit.id);
			settleUnique(level);
		}
	};
	for (let level = 0; level <= lastLevel; level++) {
		settleUnique(level);
		if (oldestFirst) settleOldest(level);
	}
	const ambiguous: Matching['ambiguous'] = [];
	const unmatched: number[] = [];
	for (const { credit, remittance } of queue) {
		if (done.has(credit.id)) continue;
		const feasible = options(credit, remittance);
		if (!feasible.length) {
			unmatched.push(credit.id);
			continue;
		}
		ambiguous.push({
			creditId: credit.id,
			options: feasible.slice(0, shownOptions).map((choice) =>
				choice.flatMap(([kind, count]) =>
					available(kind)
						.slice(0, count)
						.map((payment) => payment.id)
				)
			)
		});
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
	return { auto, ambiguous, unmatched };
}
