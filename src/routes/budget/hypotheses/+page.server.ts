import { z } from 'zod';
import { redirectWith } from '#lib/server/flash';
import { action, parse } from '#lib/server/forms';
import {
	copyVariables,
	listFormulas,
	listVariables,
	variableYears
} from '#lib/server/services/budget-versions';

export const load = async ({ url }) => {
	const years = await variableYears();
	const asked = Number(url.searchParams.get('annee'));
	const year = years.includes(asked) ? asked : new Date().getFullYear();
	const [variables, formulas, previous] = await Promise.all([
		listVariables(year),
		listFormulas(year),
		listVariables(year - 1)
	]);
	return { year, years, variables, formulas: formulas.length, previousCount: previous.length };
};

const year = z.coerce.number().int().min(2000).max(2100);

export const actions = {
	copy: action(async (data, { cookies }) => {
		const { from, to } = parse({ from: year, to: year }, data);
		const done = await copyVariables(from, to);
		redirectWith(
			cookies,
			`/budget/hypotheses?annee=${to}`,
			`${done.created} hypothèse(s) reprise(s) de ${from}, ${done.formulas} poste(s) calculé(s).`
		);
	})
};
