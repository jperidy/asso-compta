export const forecastMethods = {
	REPLAY: 'Réalisé + reste estimé d’après le passé',
	BUDGET: 'Au moins le budget',
	ACTUAL: 'Réalisé seul'
} as const;

export type ForecastMethod = keyof typeof forecastMethods;

export const sameDayLastYear = (date: string) => {
	const year = Number(date.slice(0, 4)) - 1;
	const day = date.slice(4) === '-02-29' ? '-02-28' : date.slice(4);
	return `${year}${day}`;
};

/** The past years the history covers from their first month, most recent first */
export function comparableYears(year: number, firstDate: string, count = 1) {
	const years = Array.from({ length: count }, (_, i) => year - 1 - i);
	const covered = years.filter((y) => firstDate <= `${y}-01-31`);
	// A history starting during last year is better than nothing
	return covered.length ? covered : [year - 1];
}

export const estimates = {
	smoothed: 'Les 3 dernières années, dates lissées (recommandé)',
	previous: 'L’an passé seul, à la date exacte'
} as const;

export type Estimate = keyof typeof estimates;

// Chosen by replaying past years: see docs/accounting.md
const yearWeights = [5, 3, 2];
const smoothingDays = 15;

const day = (date: string) => Date.parse(date) / 86_400_000;

/**
 * What the rest of the year should bring, from what past years brought after the same date.
 * A salary paid on the 30th one year and on the 5th the next must not change the answer: the
 * cut-off date of a past year is averaged over the days around it, and recent years count more.
 */
export function expectedRemainder(
	flows: { date: string; amountCents: number }[],
	cutoff: string,
	years: number[],
	estimate: Estimate = 'smoothed'
) {
	const year = cutoff.slice(0, 4);
	// The window never crosses the edges of the year: nothing remains on 31 December
	const window =
		estimate === 'previous'
			? 0
			: Math.min(
					smoothingDays,
					day(cutoff) - day(`${year}-01-01`),
					day(`${year}-12-31`) - day(cutoff)
				);
	let total = 0;
	let weights = 0;
	for (const [index, past] of years.entries()) {
		const reference = day(sameDayLastYear(`${past + 1}${cutoff.slice(4)}`));
		const remainder = flows.reduce((sum, flow) => {
			if (!flow.date.startsWith(`${past}-`)) return sum;
			// The share of the nearby cut-off dates that fall before this operation
			const after = Math.min(2 * window + 1, Math.max(0, day(flow.date) - reference + window));
			return sum + (flow.amountCents * after) / (2 * window + 1);
		}, 0);
		const weight = yearWeights[index] ?? 1;
		total += remainder * weight;
		weights += weight;
	}
	return weights ? Math.round(total / weights) : 0;
}

export interface Share<T> {
	flow: T;
	/** The past year the operation was booked in */
	year: number;
	/** The part of its amount that counts in the expected remainder, weights included */
	cents: number;
}

/**
 * The operations behind `expectedRemainder`, with what each adds to it. The shares add up to the
 * remainder, up to the rounding of the total.
 */
export function remainderShares<T extends { date: string; amountCents: number }>(
	flows: T[],
	cutoff: string,
	years: number[],
	estimate: Estimate = 'smoothed'
): Share<T>[] {
	const year = cutoff.slice(0, 4);
	const window =
		estimate === 'previous'
			? 0
			: Math.min(
					smoothingDays,
					day(cutoff) - day(`${year}-01-01`),
					day(`${year}-12-31`) - day(cutoff)
				);
	const weights = years.reduce((sum, _, index) => sum + (yearWeights[index] ?? 1), 0);
	const shares: Share<T>[] = [];
	for (const [index, past] of years.entries()) {
		const reference = day(sameDayLastYear(`${past + 1}${cutoff.slice(4)}`));
		const weight = yearWeights[index] ?? 1;
		for (const flow of flows) {
			if (!flow.date.startsWith(`${past}-`)) continue;
			const after = Math.min(2 * window + 1, Math.max(0, day(flow.date) - reference + window));
			if (!after) continue;
			shares.push({
				flow,
				year: past,
				cents: (flow.amountCents * after * weight) / ((2 * window + 1) * weights)
			});
		}
	}
	return shares;
}

export interface Amounts {
	/** What the rest of the year should still bring */
	remainderCents: number;
	actualCents: number;
	budgetCents: number | null;
}

export function forecast(method: ForecastMethod, amounts: Amounts) {
	const { actualCents, budgetCents, remainderCents } = amounts;
	if (method === 'ACTUAL') return actualCents;
	if (method === 'BUDGET') {
		return Math.abs(budgetCents ?? 0) > Math.abs(actualCents) ? budgetCents! : actualCents;
	}
	return actualCents + remainderCents;
}

/** Months of the year already gone, to spread yearly figures such as depreciation */
export const elapsedMonths = (date: string) => Number(date.slice(5, 7)) - 1;

export interface Investment {
	isAsset: boolean;
	year: number;
	quantity: number;
	unitPriceCents: number;
	depreciationYears: number;
	approved: boolean;
}

export const investmentTotal = (item: Investment) => item.quantity * item.unitPriceCents;

export function investmentPlan(items: Investment[], firstYear: number, years = 5) {
	return Array.from({ length: years }, (_, index) => {
		const year = firstYear + index;
		const of = items.filter((item) => item.year === year);
		const sum = (list: Investment[]) => list.reduce((s, item) => s + investmentTotal(item), 0);
		const approved = of.filter((item) => item.approved);
		return {
			year,
			assetCents: sum(approved.filter((item) => item.isAsset)),
			expenseCents: sum(approved.filter((item) => !item.isAsset)),
			rejectedCents: sum(of.filter((item) => !item.approved)),
			// A full year of straight-line depreciation of what is bought that year
			depreciationCents: approved
				.filter((item) => item.isAsset)
				.reduce((s, item) => s + Math.round(investmentTotal(item) / item.depreciationYears), 0)
		};
	});
}

/** A quantity (in hundredths) times a price (in cents) is an amount in cents; the sign tells in from out */
export const computedAmount = (quantityHundredths: number, priceCents: number, sign: 1 | -1) =>
	sign * Math.round((quantityHundredths * priceCents) / 100) || 0;
