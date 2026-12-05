import { z } from 'zod';
import { forecastMethods, type ForecastMethod } from '#lib/domain/budget';
import { parseHundredths } from '#lib/domain/money';
import { roleNames } from '#lib/domain/statement';
import { BusinessError } from '#lib/server/errors';
import { action, id, optionalId, parse, required, text } from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ url }) => ({
	...(await budget.budgetReport(
		Number(url.searchParams.get('annee')) || undefined,
		url.searchParams.get('base') === 'previous' ? 'previous' : 'smoothed'
	)),
	previousActuals: await budget.listActuals(),
	editing: Number(url.searchParams.get('poste')) || null
});

const year = z.coerce.number().int().min(2000).max(2100);

export const actions = {
	amounts: action(async (data) => {
		const selected = parse({ year }, data).year;
		for (const [prefix, target, field] of [
			['current', selected, 'amountCents'],
			['next', selected + 1, 'amountCents'],
			['previous', selected - 1, 'actualCents']
		] as const) {
			const amounts = new Map<number, number | null>();
			for (const [key, value] of data) {
				if (!key.startsWith(`${prefix}-`)) continue;
				const raw = String(value).trim();
				const cents = raw ? parseHundredths(raw) : null;
				if (raw && cents === null) {
					throw new BusinessError(`Montant illisible : ${raw}.`);
				}
				amounts.set(id.parse(key.slice(prefix.length + 1)), cents);
			}
			await budget.setBudget(target, amounts, field);
		}
		return { done: 'Budget enregistré.' };
	}),
	prefill: action(async (data) => {
		const count = await budget.prefillNextBudget(parse({ year }, data).year);
		return { done: `${count} poste(s) pré-rempli(s) à partir de l’atterrissage.` };
	}),
	line: action(async (data) => {
		const { line, ...input } = parse(
			{
				line: optionalId,
				name: required,
				section: text,
				role: z.enum(roleNames, 'Choisissez un rôle.'),
				method: z.enum(Object.keys(forecastMethods) as [ForecastMethod, ...ForecastMethod[]])
			},
			data
		);
		await budget.saveBudgetLine(input, line ?? undefined);
		return { done: 'Poste enregistré.' };
	})
};
