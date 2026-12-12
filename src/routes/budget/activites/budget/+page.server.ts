import { z } from 'zod';
import { today } from '#lib/domain/dates';
import { parseHundredths } from '#lib/domain/money';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import {
	listActivityBudgets,
	listSalesAccounts,
	saveActivityBudgets
} from '#lib/server/services/activities';

const yearOf = (url: URL) =>
	z.coerce
		.number()
		.int()
		.min(2000)
		.max(2100)
		.catch(Number(today().slice(0, 4)))
		.parse(url.searchParams.get('annee'));

export const load = async ({ url }) => {
	const year = yearOf(url);
	const [accounts, budgets] = await Promise.all([listSalesAccounts(), listActivityBudgets(year)]);
	const names = [
		...new Set([...accounts.map((a) => a.activity), ...budgets.map((b) => b.activity)])
	].filter(Boolean);
	return {
		year,
		activities: names
			.sort((a, b) => a.localeCompare(b, 'fr'))
			.map((name) => ({
				name,
				amountCents: budgets.find((b) => b.activity === name)?.amountCents ?? null
			}))
	};
};

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const year = yearOf(url);
		const amounts = new Map<string, number | null>();
		for (const [key, value] of data) {
			if (!key.startsWith('amount-')) continue;
			const raw = String(value).trim();
			const cents = raw ? parseHundredths(raw) : null;
			if (raw && cents === null) throw new BusinessError(`Montant illisible : ${raw}.`);
			amounts.set(key.slice('amount-'.length), cents);
		}
		await saveActivityBudgets(year, amounts);
		redirectWith(cookies, `/budget/activites?annee=${year}`, 'Budget enregistré.');
	})
};
