import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { action, id, parse } from '#lib/server/forms';
import {
	cancelDepreciation,
	postDepreciation,
	proposeDepreciation
} from '#lib/server/services/depreciation';
import { listFiscalYears } from '#lib/server/services/ledger';

const admin = (user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
};

export const load = async ({ url, locals }) => {
	admin(locals.user);
	const years = await listFiscalYears();
	const year =
		years.find((item) => String(item.id) === url.searchParams.get('exercice')) ?? years[0];
	if (!year) error(404, 'Aucun exercice.');
	return { years, ...(await proposeDepreciation(year.id)) };
};

export const actions = {
	post: action(async (data, { locals }) => {
		admin(locals.user);
		const count = await postDepreciation(parse({ year: id }, data).year);
		return { done: `${count} compte(s) d’amortissement comptabilisé(s).` };
	}),
	cancel: action(async (data, { locals }) => {
		admin(locals.user);
		await cancelDepreciation(parse({ year: id }, data).year);
		return { done: 'Dotations annulées.' };
	})
};
