import { investmentPlan } from '#lib/domain/budget';
import { today } from '#lib/domain/dates';
import {
	action,
	checkbox,
	hundredths,
	id,
	optionalCount,
	optionalId,
	parse,
	required,
	text
} from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ url }) => {
	const items = await budget.listInvestments();
	const current = Number(today().slice(0, 4));
	const from = Number(url.searchParams.get('depuis')) || current;
	return {
		search: url.searchParams.get('q') ?? '',
		items,
		from,
		years: [...new Set([current, ...items.map((i) => i.year)])].sort(),
		plan: investmentPlan(items, from),
		editing: items.find((i) => i.id === Number(url.searchParams.get('modifier'))) ?? null
	};
};

export const actions = {
	save: action(async (data) => {
		const { item, nature, unitPrice, quarter, ...input } = parse(
			{
				item: optionalId,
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
			item ?? undefined
		);
		return { done: 'Ligne enregistrée.' };
	}),
	remove: action(async (data) => {
		await budget.deleteInvestment(parse({ item: id }, data).item);
		return { done: 'Ligne supprimée.' };
	})
};
