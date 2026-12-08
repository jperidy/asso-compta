import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ params }) => {
	const funder =
		params.id === 'nouveau'
			? null
			: (await budget.listFunders()).find((f) => f.id === Number(params.id));
	if (funder === undefined) error(404, 'Financeur introuvable.');
	return { funder };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const input = parse({ name: required, patterns: required }, data);
		await budget.saveFunder(input, params.id === 'nouveau' ? undefined : Number(params.id));
		redirectWith(cookies, '/budget/financeurs', 'Financeur enregistré.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await budget.deleteFunder(Number(params.id));
		redirectWith(
			cookies,
			'/budget/financeurs',
			'Financeur supprimé. Les opérations ne sont pas modifiées.'
		);
	})
};
