import { redirectWith } from '#lib/server/flash';
import { action, id, parse, pastDate, paymentMethod, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { listCategories } from '#lib/server/services/directory';
import { recordIncome } from '#lib/server/services/operations';

export const load = async () => ({ categories: await listCategories('INCOME') });

export const actions = {
	default: action(async (data, { cookies }) => {
		const { amount, categoryId, method, ...input } = parse(
			{
				date: pastDate,
				label: required,
				amount: positiveAmount,
				categoryId: id,
				method: paymentMethod
			},
			data
		);
		await recordIncome({ ...input, method, amountCents: amount }, categoryId);
		redirectWith(cookies, '/operations', 'Recette enregistrée.');
	})
};
