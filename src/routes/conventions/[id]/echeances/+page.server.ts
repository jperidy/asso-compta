import { agreementOr404 } from '#lib/server/agreement-page';
import { action, date, id, parse, text } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { addInstalment, removeInstalment } from '#lib/server/services/agreements';

export const load = async ({ params }) => ({ agreement: await agreementOr404(params.id) });

export const actions = {
	add: action(async (data, { params }) => {
		const input = parse({ dueDate: date, amount: positiveAmount, label: text }, data);
		await addInstalment(Number(params.id), {
			dueDate: input.dueDate,
			amountCents: input.amount,
			label: input.label
		});
		return { done: 'Versement ajouté à l’échéancier.' };
	}),
	remove: action(async (data, { params }) => {
		await removeInstalment(Number(params.id), parse({ instalment: id }, data).instalment);
		return { done: 'Versement retiré.' };
	})
};
