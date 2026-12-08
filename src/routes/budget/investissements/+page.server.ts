import { investmentPlan } from '#lib/domain/budget';
import { today } from '#lib/domain/dates';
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
		plan: investmentPlan(items, from)
	};
};
