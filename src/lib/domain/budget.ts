export const forecastMethods = {
	REPLAY: 'Réalisé + reste de l’an passé',
	BUDGET: 'Au moins le budget',
	ACTUAL: 'Réalisé seul'
} as const;

export type ForecastMethod = keyof typeof forecastMethods;

export const sameDayLastYear = (date: string) => {
	const year = Number(date.slice(0, 4)) - 1;
	const day = date.slice(4) === '-02-29' ? '-02-28' : date.slice(4);
	return `${year}${day}`;
};

export interface Amounts {
	previousCents: number;
	previousToDateCents: number;
	actualCents: number;
	budgetCents: number | null;
}

export function forecast(method: ForecastMethod, amounts: Amounts) {
	const { actualCents, budgetCents, previousCents, previousToDateCents } = amounts;
	if (method === 'ACTUAL') return actualCents;
	if (method === 'BUDGET') {
		return Math.abs(budgetCents ?? 0) > Math.abs(actualCents) ? budgetCents! : actualCents;
	}
	return actualCents + previousCents - previousToDateCents;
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
