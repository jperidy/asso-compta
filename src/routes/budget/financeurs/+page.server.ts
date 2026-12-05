import { action, id, optionalId, parse, required } from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async () => ({
	funders: await budget.listFunders(),
	unknown: await budget.unknownSubsidies()
});

export const actions = {
	save: action(async (data) => {
		const { funder, ...input } = parse(
			{ funder: optionalId, name: required, patterns: required },
			data
		);
		await budget.saveFunder(input, funder ?? undefined);
		return { done: 'Financeur enregistré.' };
	}),
	delete: action(async (data) => {
		await budget.deleteFunder(parse({ funder: id }, data).funder);
		return { done: 'Financeur supprimé. Les opérations ne sont pas modifiées.' };
	})
};
