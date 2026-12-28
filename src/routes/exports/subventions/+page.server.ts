import { error } from '@sveltejs/kit';
import { action, id, parse } from '#lib/server/forms';
import { adminOnly } from '#lib/server/grant-form';
import { cancelRelease, postRelease, proposeRelease } from '#lib/server/services/grants';
import { listFiscalYears } from '#lib/server/services/ledger';

export const load = async ({ url, locals }) => {
	adminOnly(locals.user);
	const years = await listFiscalYears();
	const year =
		years.find((item) => String(item.id) === url.searchParams.get('exercice')) ?? years[0];
	if (!year) error(404, 'Aucun exercice.');
	return { years, ...(await proposeRelease(year.id)) };
};

export const actions = {
	post: action(async (data, { locals }) => {
		adminOnly(locals.user);
		await postRelease(parse({ year: id }, data).year);
		return { done: 'Quote-part de subventions comptabilisée.' };
	}),
	cancel: action(async (data, { locals }) => {
		adminOnly(locals.user);
		await cancelRelease(parse({ year: id }, data).year);
		return { done: 'Reprise annulée.' };
	})
};
