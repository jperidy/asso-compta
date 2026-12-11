import { error } from '@sveltejs/kit';
import { date, hundredths, parse, required, text } from './forms';
import { getLoan, type LoanInput } from './services/loans';

export const readLoan = (data: FormData): LoanInput => {
	const { principal, ...input } = parse(
		{ label: required, lender: text, principal: hundredths, startDate: date, notes: text },
		data
	);
	return { ...input, principalCents: principal };
};

export async function loanOr404(id: string) {
	const loan = await getLoan(Number(id));
	if (!loan) error(404, 'Emprunt introuvable.');
	return loan;
}
