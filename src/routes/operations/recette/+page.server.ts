import { redirectWith } from '#lib/server/flash';
import { action, id, parse, pastDate, paymentMethod, required } from '#lib/server/forms';
import { positiveAmount } from '#lib/server/operation-form';
import { listCategories } from '#lib/server/services/directory';
import { recordIncome } from '#lib/server/services/operations';
import { today } from '#lib/domain/dates';
import { seriesAddress, seriesDefaults } from '#lib/server/series';

export const load = async ({ url }) => ({
	categories: await listCategories('INCOME'),
	series: seriesDefaults(url, today())
});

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
		if (data.get('again')) {
			redirectWith(
				cookies,
				seriesAddress('/operations/recette', input.date, method),
				'Recette enregistrée. Vous pouvez en saisir une autre.'
			);
		}
		redirectWith(cookies, '/operations', 'Recette enregistrée.');
	})
};
