import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { loanOr404, readLoan } from '#lib/server/loan-form';
import { deleteLoan, saveLoan } from '#lib/server/services/loans';

export const load = async ({ params }) => ({ loan: await loanOr404(params.id) });

export const actions = {
	save: action(async (data, { params, cookies }) => {
		await saveLoan(readLoan(data), Number(params.id));
		redirectWith(cookies, cameFrom(data, `/emprunts/${params.id}`), 'Emprunt mis à jour.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteLoan(Number(params.id));
		redirectWith(cookies, '/emprunts', 'Emprunt supprimé.');
	})
};
