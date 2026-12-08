import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { forecastMethods, type ForecastMethod } from '#lib/domain/budget';
import { roleNames } from '#lib/domain/statement';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required, text } from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ params, url }) => {
	const line =
		params.id === 'nouveau'
			? null
			: (await budget.listBudgetLines()).find((l) => l.id === Number(params.id));
	if (line === undefined) error(404, 'Poste de budget introuvable.');
	return { line, year: Number(url.searchParams.get('annee')) || null };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const input = parse(
			{
				name: required,
				section: text,
				role: z.enum(roleNames, 'Choisissez un rôle.'),
				method: z.enum(Object.keys(forecastMethods) as [ForecastMethod, ...ForecastMethod[]])
			},
			data
		);
		await budget.saveBudgetLine(input, params.id === 'nouveau' ? undefined : Number(params.id));
		const year = Number(data.get('year'));
		redirectWith(cookies, `/budget/detail${year ? `?annee=${year}` : ''}`, 'Poste enregistré.');
	})
};
