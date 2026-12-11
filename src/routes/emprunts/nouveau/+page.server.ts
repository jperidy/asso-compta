import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readLoan } from '#lib/server/loan-form';
import { saveLoan } from '#lib/server/services/loans';

export const actions = {
	default: action(async (data, { cookies }) => {
		const loan = await saveLoan(readLoan(data));
		redirectWith(cookies, `/emprunts/${loan.id}`, 'Emprunt enregistré.');
	})
};
