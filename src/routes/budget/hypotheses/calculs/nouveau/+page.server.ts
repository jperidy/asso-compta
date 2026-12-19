import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { listBudgetLines } from '#lib/server/services/budget';
import { listVariables, saveFormula } from '#lib/server/services/budget-versions';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || new Date().getFullYear();
	return { year, lines: await listBudgetLines(), variables: await listVariables(year) };
};

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse(
			{
				year: z.coerce.number().int(),
				lineId: id,
				quantityVariableId: id,
				priceVariableId: id,
				sign: z.enum(['1', '-1'])
			},
			data
		);
		await saveFormula({ ...input, sign: input.sign === '1' ? 1 : -1 });
		redirectWith(cookies, `/budget/hypotheses/calculs?annee=${input.year}`, 'Poste calculé.');
	})
};
