import { expectedRemainder, remainderShares, type Share } from './budget';
import { operatingRoles, type Role } from './statement';

/** The income statement side of the budget, products first */
export const landingRoles = [
	'REVENUE',
	'SUBSIDY',
	'OTHER_INCOME',
	'GRANT_RELEASE',
	'FINANCIAL_INCOME',
	'EXCEPTIONAL',
	'STAFF',
	'DIRECT_COST',
	'EXTERNAL_COST',
	'DEPRECIATION',
	'FINANCIAL_COST'
] as const satisfies readonly Role[];

export type LandingRole = (typeof landingRoles)[number];

export const isProductRole = (role: Role) =>
	(['REVENUE', 'SUBSIDY', 'OTHER_INCOME', 'GRANT_RELEASE', 'FINANCIAL_INCOME'] as Role[]).includes(
		role
	);

// Longest prefix first: see the French chart of accounts for non-profits
const accountRoles: [string, LandingRole][] = [
	['747', 'GRANT_RELEASE'],
	['777', 'GRANT_RELEASE'],
	['781', 'OTHER_INCOME'],
	['70', 'REVENUE'],
	['74', 'SUBSIDY'],
	['76', 'FINANCIAL_INCOME'],
	['77', 'EXCEPTIONAL'],
	['7', 'OTHER_INCOME'],
	['60', 'DIRECT_COST'],
	['63', 'STAFF'],
	['64', 'STAFF'],
	['66', 'FINANCIAL_COST'],
	['67', 'EXCEPTIONAL'],
	['68', 'DEPRECIATION'],
	['69', 'EXCEPTIONAL'],
	['6', 'EXTERNAL_COST']
];

export const roleOfAccount = (code: string) =>
	accountRoles.find(([prefix]) => code.startsWith(prefix))![1];

/** The entry of the longest account number the code starts with */
export function byPrefix<T>(map: Map<string, T>, code: string) {
	for (let length = code.length; length > 1; length--) {
		const found = map.get(code.slice(0, length));
		if (found !== undefined) return found;
	}
	return undefined;
}

export interface Correction {
	/** What was still expected when the figure was typed */
	remainingCents: number;
	/** What the books held at that time */
	actualCents: number;
}

/** What has been booked since a typed remainder is taken off it, never turning it around */
export function correctedRemaining({ remainingCents, actualCents }: Correction, actual: number) {
	const booked = actual - actualCents;
	if (booked * remainingCents <= 0) return remainingCents;
	return Math.abs(booked) < Math.abs(remainingCents) ? remainingCents - booked : 0;
}

export interface Flow {
	date: string;
	amountCents: number;
}

export interface Pending {
	/** Booked for this year up to the cut-off date */
	actualCents: number;
	/** Already booked, dated after the cut-off date */
	aheadCents: number;
	budgetCents: number | null;
	/** Typed figure of a line the accountant books at year end */
	typedCents: number | null;
}

const larger = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b);

export type Basis = 'typed' | 'history' | 'budget' | 'none';

/** What the rule alone expects, and which rule it was */
function expectation(
	pending: Pending,
	history: { flows: Flow[]; years: number[] },
	cutoff: string
): { basis: Basis; expectedCents: number } {
	const { actualCents, budgetCents, typedCents } = pending;
	if (typedCents !== null) {
		return { basis: 'typed', expectedCents: larger(typedCents, actualCents) - actualCents };
	}
	if (history.years.length) {
		// Accounting dates are steady from a year to the next: no smoothing
		return {
			basis: 'history',
			expectedCents: expectedRemainder(history.flows, cutoff, history.years, 'previous')
		};
	}
	if (budgetCents !== null) {
		return { basis: 'budget', expectedCents: larger(budgetCents, actualCents) - actualCents };
	}
	return { basis: 'none', expectedCents: 0 };
}

/**
 * What the rest of the year should still bring to the books. Past years with dated entries are
 * replayed: whatever they booked after the same date, year-end entries included. Without them,
 * the budget is the best guess, unless it is already exceeded.
 */
export function remainingCents(
	pending: Pending,
	history: { flows: Flow[]; years: number[] },
	cutoff: string
) {
	const { expectedCents } = expectation(pending, history, cutoff);
	return pending.aheadCents ? larger(pending.aheadCents, expectedCents) : expectedCents;
}

export interface Explanation<T extends Flow> {
	basis: Basis;
	/** What the rule alone expects, before the entries already dated ahead */
	expectedCents: number;
	/** The past operations that make it up, for the replay of past years */
	shares: Share<T>[];
	/** Entries already booked, dated after the cut-off date */
	ahead: T[];
	/** They are the proposal when they exceed what the rule expects */
	aheadKept: boolean;
	proposedCents: number;
}

/** The same answer as `remainingCents`, with the operations and the rule behind it */
export function explainRemainder<T extends Flow>(
	pending: Pending,
	history: { flows: T[]; years: number[] },
	cutoff: string,
	ahead: T[]
): Explanation<T> {
	const { basis, expectedCents } = expectation(pending, history, cutoff);
	const shares =
		basis === 'history' ? remainderShares(history.flows, cutoff, history.years, 'previous') : [];
	const aheadKept =
		pending.aheadCents !== 0 && Math.abs(pending.aheadCents) > Math.abs(expectedCents);
	return {
		basis,
		expectedCents,
		shares: shares.sort((a, b) => a.flow.date.localeCompare(b.flow.date) || b.year - a.year),
		ahead: [...ahead].sort((a, b) => a.date.localeCompare(b.date)),
		aheadKept,
		proposedCents: pending.aheadCents ? larger(pending.aheadCents, expectedCents) : expectedCents
	};
}

export const ebeRoles: Role[] = ['REVENUE', ...operatingRoles];
