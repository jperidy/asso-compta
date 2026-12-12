import { expectedRemainder } from './budget';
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
	const { actualCents, aheadCents, budgetCents, typedCents } = pending;
	const larger = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b);
	let expected = 0;
	if (typedCents !== null) {
		expected = larger(typedCents, actualCents) - actualCents;
	} else if (history.years.length) {
		// Accounting dates are steady from a year to the next: no smoothing
		expected = expectedRemainder(history.flows, cutoff, history.years, 'previous');
	} else if (budgetCents !== null) {
		expected = larger(budgetCents, actualCents) - actualCents;
	}
	return aheadCents ? larger(aheadCents, expected) : expected;
}

export const ebeRoles: Role[] = ['REVENUE', ...operatingRoles];
