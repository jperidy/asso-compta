import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { listFormulas, removeFormula } from '#lib/server/services/budget-versions';
import { z } from 'zod';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || new Date().getFullYear();
	return { year, formulas: await listFormulas(year) };
};

export const actions = {
	remove: action(async (data, { cookies }) => {
		const { year, lineId } = parse({ year: z.coerce.number().int(), lineId: id }, data);
		await removeFormula(year, lineId);
		redirectWith(cookies, `/budget/hypotheses/calculs?annee=${year}`, 'Calcul retiré.');
	})
};
