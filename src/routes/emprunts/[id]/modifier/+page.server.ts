import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { loanOr404, readLoan } from '#lib/server/loan-form';
import { listContacts } from '#lib/server/services/directory';
import { saveLoan } from '#lib/server/services/loans';

export const load = async ({ params }) => ({
	loan: await loanOr404(params.id),
	contacts: await listContacts()
});

export const actions = {
	save: action(async (data, { params, cookies }) => {
		await saveLoan(await readLoan(data), Number(params.id));
		redirectWith(cookies, cameFrom(data, `/emprunts/${params.id}`), 'Emprunt mis à jour.');
	})
};
