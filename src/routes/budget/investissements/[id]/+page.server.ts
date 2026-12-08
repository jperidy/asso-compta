import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	checkbox,
	hundredths,
	id,
	optionalCount,
	parse,
	required,
	text
} from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ params, url }) => {
	const item =
		params.id === 'nouveau'
			? null
			: (await budget.listInvestments()).find((i) => i.id === Number(params.id));
	if (item === undefined) error(404, 'Achat prévu introuvable.');
	return { item, from: Number(url.searchParams.get('depuis')) || Number(today().slice(0, 4)) };
};

/** The list as the user left it, which a form action would otherwise forget */
const listing = (data: FormData) =>
	`/budget/investissements?depuis=${Number(data.get('from')) || today().slice(0, 4)}`;

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const { nature, unitPrice, quarter, ...input } = parse(
			{
				family: required,
				label: required,
				nature: text,
				year: id,
				quarter: optionalCount,
				quantity: id,
				unitPrice: hundredths,
				funding: text,
				depreciationYears: id,
				priority: optionalCount,
				approved: checkbox
			},
			data
		);
		await budget.saveInvestment(
			{ ...input, quarter, isAsset: nature !== 'expense', unitPriceCents: unitPrice },
			params.id === 'nouveau' ? undefined : Number(params.id)
		);
		redirectWith(cookies, listing(data), 'Ligne enregistrée.');
	}),
	remove: action(async (data, { params, cookies }) => {
		await budget.deleteInvestment(Number(params.id));
		redirectWith(cookies, listing(data), 'Ligne supprimée.');
	})
};
