import { addDays } from './dates';
import type { Line } from './accounting';
import { depreciatedAt } from './inventory';

export const grantAccount = '139';
export const grantResultAccount = '747';

export interface Grant {
	amountCents: number;
	/** Empty, like a duration of 0, while the financed asset is not known: nothing is released */
	startDate: string;
	years: number;
}

/** A part of a grant spent on an asset */
export interface AssetPart {
	/** What the grant pays of it */
	amountCents: number;
	asset: { date: string; amountCents: number; years: number };
}

export interface FullGrant extends Grant {
	releasedBeforeCents: number;
	/** End of the last year released before the books started here */
	releasedUntil: string;
	assets: AssetPart[];
}

const day = (date: string) =>
	Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86_400_000;

const anniversary = (date: string, years: number) => `${+date.slice(0, 4) + years}${date.slice(4)}`;

export const grantEnd = (grant: Grant) => addDays(anniversary(grant.startDate, grant.years), -1);

/**
 * Released from the first day to the evening of `to`, straight line: each year of the grant takes an
 * equal share, spread by day inside that year. Only the total is rounded, so that the years add up.
 */
export function releasedAt(grant: Grant, to: string) {
	if (!grant.startDate || grant.years <= 0) return 0;
	let shares = 0;
	for (let index = 0; index < grant.years; index++) {
		const start = anniversary(grant.startDate, index);
		if (start > to) break;
		const next = anniversary(grant.startDate, index + 1);
		shares += next <= to ? 1 : (day(to) - day(start) + 1) / (day(next) - day(start));
	}
	return Math.round((grant.amountCents * shares) / grant.years);
}

/** An asset without a date or a duration is not written off: the grant's own dates apply to its part */
export const isWrittenOff = ({ asset }: AssetPart) =>
	!!asset.date && asset.years > 0 && asset.amountCents > 0;

/** All that should have been released at the end of a fiscal year */
export function grantReleasedAt(
	grant: FullGrant,
	year: { startDate: string; endDate: string },
	startMonth = 1
) {
	if (!grant.assets.length) return releasedAt(grant, year.endDate);
	let cents = 0;
	for (const part of grant.assets) {
		if (!isWrittenOff(part)) {
			cents += releasedAt({ ...grant, amountCents: part.amountCents }, year.endDate);
			continue;
		}
		const worn = depreciatedAt(part.asset, Number(year.startDate.slice(0, 4)), startMonth);
		cents += Math.round((part.amountCents * worn) / part.asset.amountCents);
	}
	return Math.min(cents, grant.amountCents);
}

/**
 * The release of a year is what is missing to reach the total due at its end: a duration corrected
 * after a closed year is caught up in the open one, and never changes what was booked.
 */
export function grantYearRelease(
	grant: FullGrant,
	year: { startDate: string; endDate: string },
	bookedCents: number,
	startMonth = 1
) {
	if (grant.releasedUntil && year.endDate <= grant.releasedUntil) return 0;
	return grantReleasedAt(grant, year, startMonth) - grant.releasedBeforeCents - bookedCents;
}

/** The other way round when a correction takes back more than the year releases */
export function grantLines(releaseCents: number): Line[] {
	if (!releaseCents) return [];
	const cents = Math.abs(releaseCents);
	const [debit, credit] =
		releaseCents > 0 ? [grantAccount, grantResultAccount] : [grantResultAccount, grantAccount];
	return [
		{ accountCode: debit, debitCents: cents, creditCents: 0 },
		{ accountCode: credit, debitCents: 0, creditCents: cents }
	];
}

/**
 * Gap between account 131 and the grants listed: above zero, some booked grants are not listed.
 * A grant fully released may have been cleared from the accounts or not: both are accepted.
 */
export function unlistedCents(
	balanceCents: number,
	grants: { amountCents: number; finished: boolean }[]
) {
	const sum = (rows: typeof grants) => rows.reduce((total, row) => total + row.amountCents, 0);
	const all = balanceCents - sum(grants);
	const running = balanceCents - sum(grants.filter((grant) => !grant.finished));
	return all === 0 || running === 0 ? 0 : running;
}
