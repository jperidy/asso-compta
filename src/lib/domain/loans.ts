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

export interface Drawdown {
	date: string;
	amountCents: number;
}

export interface Terms {
	principalCents: number;
	rateHundredths: number;
	durationMonths: number;
	firstDueDate: string;
}

export const hasTerms = (terms: Terms) => terms.durationMonths > 0 && terms.firstDueDate !== '';

/** The same day some months later, or the last day of a month too short for it */
export function addMonths(date: string, months: number) {
	const [year, month, day] = date.split('-').map(Number) as [number, number, number];
	const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
	return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
		.toISOString()
		.slice(0, 10);
}

/** Money received from the lender up to a day */
export const drawnCapital = (principalCents: number, drawdowns: Drawdown[], date: string) =>
	drawdowns.length
		? drawdowns
				.filter((drawdown) => drawdown.date <= date)
				.reduce((sum, drawdown) => sum + drawdown.amountCents, 0)
		: principalCents;

/** The equal payment that repays the whole loan over its duration */
export function monthlyPayment({ principalCents, rateHundredths, durationMonths }: Terms) {
	const rate = rateHundredths / 120_000;
	return Math.round(
		rate
			? (principalCents * rate) / (1 - (1 + rate) ** -durationMonths)
			: principalCents / durationMonths
	);
}

/**
 * The instalments that follow those already recorded. As banks do while a loan is paid out in several
 * times, the capital of each instalment is the one of the whole loan and the interest is owed on what
 * has been received only.
 */
export function buildSchedule(terms: Terms, drawdowns: Drawdown[], recorded: Instalment[] = []) {
	const { principalCents, rateHundredths, durationMonths, firstDueDate } = terms;
	const rate = rateHundredths / 120_000;
	const payment = monthlyPayment(terms);
	const last =
		recorded
			.map((instalment) => instalment.dueDate)
			.sort()
			.at(-1) ?? '';
	let repaid = recorded.reduce((sum, instalment) => sum + instalment.principalCents, 0);
	let theoretical = principalCents;
	const schedule: Instalment[] = [];
	for (let index = 0; index < durationMonths; index++) {
		const dueDate = addMonths(firstDueDate, index);
		const planned = payment - Math.round(theoretical * rate);
		theoretical -= planned;
		if (dueDate <= last) continue;
		const owed = Math.max(0, drawnCapital(principalCents, drawdowns, dueDate) - repaid);
		const capital = index === durationMonths - 1 ? owed : Math.min(planned, owed);
		const interest = Math.round(owed * rate);
		if (capital + interest === 0) continue;
		repaid += capital;
		schedule.push({ dueDate, principalCents: capital, interestCents: interest });
	}
	return schedule;
}

export interface LoanState {
	principalCents: number;
	drawdowns: Drawdown[];
	instalments: Instalment[];
}

/** What all the loans cost this year and the following ones, and what is still owed at each end */
export function loanOutlook(loans: LoanState[], now: string, count = 6) {
	const first = Number(now.slice(0, 4));
	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
	const drawn = loans.map((loan) => drawnCapital(loan.principalCents, loan.drawdowns, now));
	const owedOn = (date: string) =>
		sum(loans.map((loan, index) => remainingCapital(drawn[index]!, loan.instalments, date)));
	const years = Array.from({ length: count }, (_, index) => {
		const year = first + index;
		const due = loans.flatMap((loan) =>
			loan.instalments.filter((item) => item.dueDate.startsWith(`${year}-`))
		);
		return {
			year,
			capitalCents: sum(due.map((item) => item.principalCents)),
			interestCents: sum(due.map((item) => item.interestCents)),
			owedAtEndCents: owedOn(`${year}-12-31`)
		};
	});
	return {
		owedCents: owedOn(now),
		toDrawCents: sum(loans.map((loan, index) => loan.principalCents - drawn[index]!)),
		years
	};
}
