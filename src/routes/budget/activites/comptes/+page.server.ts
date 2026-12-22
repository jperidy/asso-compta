import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listSalesAccounts, saveActivities } from '#lib/server/services/activities';
import { today } from '#lib/domain/dates';

export const load = async ({ url }) => ({
	year: Number(url.searchParams.get('annee')) || Number(today().slice(0, 4)),
	accounts: await listSalesAccounts()
});

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const chosen = new Map(
			[...data]
				.filter(([key]) => key.startsWith('activity-'))
				.map(([key, value]) => [key.slice('activity-'.length), String(value)])
		);
		await saveActivities(chosen);
		redirectWith(cookies, `/budget/activites${url.search}`, 'Regroupements enregistrés.');
	})
};
