import { today } from '#lib/domain/dates';
import { listActivityBudgets, listSalesAccounts } from '#lib/server/services/activities';

export const load = async ({ url }) => {
	const year = Number(url.searchParams.get('annee')) || Number(today().slice(0, 4));
	const [accounts, budgets] = await Promise.all([listSalesAccounts(), listActivityBudgets(year)]);
	const names = [
		...new Set([...accounts.map((a) => a.activity), ...budgets.map((b) => b.activity)])
	].filter(Boolean);
	return {
		year,
		accounts,
		activities: names
			.sort((a, b) => a.localeCompare(b, 'fr'))
			.map((name) => ({
				name,
				budgetCents: budgets.find((b) => b.activity === name)?.amountCents ?? null,
				accounts: accounts.filter((a) => a.activity === name).length
			}))
	};
};
