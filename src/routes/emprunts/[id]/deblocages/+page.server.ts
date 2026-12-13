import { action, date, hundredths, id, parse } from '#lib/server/forms';
import { loanOr404 } from '#lib/server/loan-form';
import { addDrawdown, removeDrawdown } from '#lib/server/services/loans';

export const load = async ({ params }) => ({ loan: await loanOr404(params.id) });

export const actions = {
	add: action(async (data, { params }) => {
		const input = parse({ date, amount: hundredths }, data);
		await addDrawdown(Number(params.id), { date: input.date, amountCents: input.amount });
		return { done: 'Déblocage ajouté, échéancier recalculé.' };
	}),
	remove: action(async (data, { params }) => {
		await removeDrawdown(Number(params.id), parse({ drawdown: id }, data).drawdown);
		return { done: 'Déblocage retiré.' };
	})
};
