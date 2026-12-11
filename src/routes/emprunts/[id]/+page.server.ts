import { today } from '#lib/domain/dates';
import { loanOr404 } from '#lib/server/loan-form';
import { loanFigures } from '#lib/server/services/loans';

export const load = async ({ params }) => {
	const loan = await loanOr404(params.id);
	return { loan, today: today(), figures: (await loanFigures(loan.id, today()))! };
};
