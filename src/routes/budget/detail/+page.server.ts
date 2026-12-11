import type { Estimate } from '#lib/domain/budget';
import { z } from 'zod';
import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { action, id, parse } from '#lib/server/forms';
import * as budget from '#lib/server/services/budget';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || undefined;
	const chosen = url.searchParams.get('base') === 'previous' ? 'previous' : 'smoothed';
	const other = chosen === 'previous' ? 'smoothed' : 'previous';
	const [report, alternative] = await Promise.all([
		budget.budgetReport(year, chosen),
		budget.budgetReport(year, other)
	]);
	return {
		...report,
		estimate: chosen as Estimate,
		alternative: { estimate: other as Estimate, endCents: alternative.endCents },
		previousActuals: await budget.listActuals()
	};
};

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
	})
};
