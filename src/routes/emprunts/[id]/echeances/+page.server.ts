import { action, date, id, parse } from '#lib/server/forms';
import { loanOr404 } from '#lib/server/loan-form';
import { addLoanInstalment, removeLoanInstalment } from '#lib/server/services/loans';
import { optionalHundredths } from '#lib/server/forms';

export const load = async ({ params }) => ({ loan: await loanOr404(params.id) });

export const actions = {
	add: action(async (data, { params }) => {
		const input = parse(
			{ dueDate: date, principal: optionalHundredths, interest: optionalHundredths },
			data
		);
		await addLoanInstalment(Number(params.id), {
			dueDate: input.dueDate,
			principalCents: input.principal,
			interestCents: input.interest
		});
		return { done: 'Échéance ajoutée.' };
	}),
	remove: action(async (data, { params }) => {
		await removeLoanInstalment(Number(params.id), parse({ instalment: id }, data).instalment);
		return { done: 'Échéance retirée.' };
	})
};
