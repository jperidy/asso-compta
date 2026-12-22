import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readLoan } from '#lib/server/loan-form';
import { listContacts } from '#lib/server/services/directory';
import { saveLoan } from '#lib/server/services/loans';

export const load = async () => ({ contacts: await listContacts() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const loan = await saveLoan(await readLoan(data));
		redirectWith(cookies, `/emprunts/${loan.id}`, 'Emprunt enregistré.');
	})
};
