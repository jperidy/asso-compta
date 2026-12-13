import { error } from '@sveltejs/kit';
import {
	date,
	hundredths,
	optionalCount,
	optionalDate,
	optionalHundredths,
	parse,
	required,
	text
} from './forms';
import { getLoan, type LoanInput } from './services/loans';

export const readLoan = (data: FormData): LoanInput => {
	const { principal, rate, duration, ...input } = parse(
		{
			label: required,
			lender: text,
			principal: hundredths,
			startDate: date,
			notes: text,
			reference: text,
			rate: optionalHundredths,
			duration: optionalCount,
			firstDueDate: optionalDate,
			drawDeadline: optionalDate
		},
		data
	);
	return {
		...input,
		principalCents: principal,
		rateHundredths: rate,
		durationMonths: duration ?? 0,
		firstDueDate: input.firstDueDate ?? '',
		drawDeadline: input.drawDeadline ?? ''
	};
};

export async function loanOr404(id: string) {
	const loan = await getLoan(Number(id));
	if (!loan) error(404, 'Emprunt introuvable.');
	return loan;
}
