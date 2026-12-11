import { addDays } from './dates';
import type { Line } from './accounting';

export const grantAccount = '139';
export const grantResultAccount = '747';

export interface Grant {
	amountCents: number;
	startDate: string;
	years: number;
}

const day = (date: string) =>
	Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86_400_000;

export const grantEnd = (grant: Grant) =>
	addDays(`${+grant.startDate.slice(0, 4) + grant.years}${grant.startDate.slice(4)}`, -1);

const anniversary = (date: string, years: number) => `${+date.slice(0, 4) + years}${date.slice(4)}`;

/** Straight line: each year of the grant releases an equal share, spread by day inside that year */
export function grantRelease(grant: Grant, from: string, to: string) {
	let cents = 0;
	for (let index = 0; index < grant.years; index++) {
		const start = anniversary(grant.startDate, index);
		const next = anniversary(grant.startDate, index + 1);
		const end = addDays(next, -1);
		const lower = start > from ? start : from;
		const upper = end < to ? end : to;
		if (upper < lower) continue;
		const window = day(next) - day(start);
		const shared = day(upper) - day(lower) + 1;
		cents += (grant.amountCents / grant.years) * (shared / window);
	}
	return Math.round(cents);
}

export function grantLines(releaseCents: number): Line[] {
	return releaseCents > 0
		? [
				{ accountCode: grantAccount, debitCents: releaseCents, creditCents: 0 },
				{ accountCode: grantResultAccount, debitCents: 0, creditCents: releaseCents }
			]
		: [];
}
