export interface Instalment {
	dueDate: string;
	principalCents: number;
	interestCents: number;
}

const days = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** What is still owed to the lender once the instalments due up to a day are paid */
export const remainingCapital = (principalCents: number, instalments: Instalment[], date: string) =>
	principalCents -
	instalments
		.filter((instalment) => instalment.dueDate <= date)
		.reduce((sum, instalment) => sum + instalment.principalCents, 0);

/** Interest earned by the lender since the last instalment and not yet due: the share of the next one */
export function accruedInterest(instalments: Instalment[], startDate: string, date: string) {
	const sorted = [...instalments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
	const next = sorted.find((instalment) => instalment.dueDate > date);
	if (!next) return 0;
	const before = sorted.filter((instalment) => instalment.dueDate <= date);
	const from = before.at(-1)?.dueDate ?? startDate;
	if (date <= from) return 0;
	return Math.round((next.interestCents * days(from, date)) / days(from, next.dueDate));
}

export const nextInstalment = (instalments: Instalment[], date: string) =>
	[...instalments]
		.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
		.find((instalment) => instalment.dueDate > date);
