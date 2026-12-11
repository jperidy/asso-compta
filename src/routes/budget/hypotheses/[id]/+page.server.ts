import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, hundredths, parse, required, text } from '#lib/server/forms';
import { deleteVariable, listVariables, saveVariable } from '#lib/server/services/budget-versions';

export const load = async ({ params }) => {
	const variable =
		params.id === 'nouveau'
			? null
			: (await listVariables()).find((item) => item.id === Number(params.id));
	if (variable === undefined) error(404, 'Hypothèse introuvable.');
	return { variable };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const { value, ...input } = parse(
			{ name: required, value: hundredths, unit: text, explanation: text },
			data
		);
		await saveVariable(
			{ ...input, valueHundredths: value },
			params.id === 'nouveau' ? undefined : Number(params.id)
		);
		redirectWith(cookies, '/budget/hypotheses', 'Hypothèse enregistrée.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteVariable(Number(params.id));
		redirectWith(cookies, '/budget/hypotheses', 'Hypothèse supprimée.');
	})
};
