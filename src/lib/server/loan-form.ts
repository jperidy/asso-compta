import { error } from '@sveltejs/kit';
import {
	date,
	hundredths,
	optionalCount,
	optionalDate,
	optionalHundredths,
	optionalId,
	parse,
	required,
	text
} from './forms';
import { resolveContact } from './purchase-form';
import { getLoan, type LoanInput } from './services/loans';

export const readLoan = async (data: FormData): Promise<LoanInput> => {
	const { principal, rate, duration, contactId, newContact, ...input } = parse(
		{
			label: required,
			lender: text,
			contactId: optionalId,
			newContact: text,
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
		contactId: await resolveContact(contactId, newContact, 'SUPPLIER', data),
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
