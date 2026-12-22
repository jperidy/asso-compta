import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { loanOr404 } from '#lib/server/loan-form';
import { deleteLoan } from '#lib/server/services/loans';

export const load = async ({ params }) => {
	const loan = await loanOr404(params.id);
	return { id: loan.id, lender: loan.lender, label: loan.label };
};

export const actions = {
	default: action(async (_, { params, cookies }) => {
		await deleteLoan(Number(params.id));
		redirectWith(cookies, '/emprunts', 'Emprunt supprimé.');
	})
};
