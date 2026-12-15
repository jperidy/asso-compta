import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { action, id, parse, text } from '#lib/server/forms';
import { listFiscalYears } from '#lib/server/services/ledger';
import { cancelCutoff, postCutoff, proposeCutoff } from '#lib/server/services/cutoff';

export const load = async ({ url }) => {
	const years = await listFiscalYears();
	const year =
		years.find((item) => String(item.id) === url.searchParams.get('exercice')) ?? years[0];
	if (!year) error(404, 'Aucun exercice.');
	return { years, ...(await proposeCutoff(year.id)) };
};

const admin = (user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
};

export const actions = {
	post: action(async (data, { locals }) => {
		admin(locals.user);
		const { year } = parse({ year: id }, data);
		const keys = data.getAll('key').map((key) => text.parse(key));
		const count = await postCutoff(year, keys);
		return { done: `${count} lignes régularisées, avec leur extourne à l’ouverture.` };
	}),
	cancel: action(async (data, { locals }) => {
		admin(locals.user);
		const { year } = parse({ year: id }, data);
		await cancelCutoff(year);
		return { done: 'Régularisations annulées.' };
	})
};
