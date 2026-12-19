import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, hundredths, parse, required, text } from '#lib/server/forms';
import { db } from '#lib/server/db';
import { deleteVariable, saveVariable } from '#lib/server/services/budget-versions';

export const load = async ({ params, url }) => {
	const variable =
		params.id === 'nouveau'
			? null
			: await db().budgetVariable.findUnique({ where: { id: Number(params.id) } });
	if (variable === undefined || (params.id !== 'nouveau' && !variable)) {
		error(404, 'Hypothèse introuvable.');
	}
	const year =
		variable?.year ?? (Number(url.searchParams.get('annee')) || new Date().getFullYear());
	return { variable, year };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const { value, year, ...input } = parse(
			{ name: required, value: hundredths, unit: text, explanation: text, year: required },
			data
		);
		await saveVariable(
			{ ...input, year: Number(year), valueHundredths: value },
			params.id === 'nouveau' ? undefined : Number(params.id)
		);
		redirectWith(cookies, `/budget/hypotheses?annee=${year}`, 'Hypothèse enregistrée.');
	}),
	delete: action(async (data, { params, cookies }) => {
		await deleteVariable(Number(params.id));
		const year = Number(data.get('year')) || new Date().getFullYear();
		redirectWith(cookies, `/budget/hypotheses?annee=${year}`, 'Hypothèse supprimée.');
	})
};
