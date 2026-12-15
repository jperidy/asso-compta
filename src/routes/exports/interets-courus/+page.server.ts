import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { action, id, parse } from '#lib/server/forms';
import { listFiscalYears } from '#lib/server/services/ledger';
import {
	cancelLoanInterest,
	postLoanInterest,
	proposeLoanInterest
} from '#lib/server/services/loans';

const admin = (user?: { access: string } | null) => {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
};

export const load = async ({ url, locals }) => {
	admin(locals.user);
	const years = await listFiscalYears();
	const year =
		years.find((item) => String(item.id) === url.searchParams.get('exercice')) ?? years[0];
	if (!year) error(404, 'Aucun exercice.');
	return { years, ...(await proposeLoanInterest(year.id)) };
};

export const actions = {
	post: action(async (data, { locals }) => {
		admin(locals.user);
		await postLoanInterest(parse({ year: id }, data).year);
		return { done: 'Intérêts courus comptabilisés, avec leur extourne à l’ouverture.' };
	}),
	cancel: action(async (data, { locals }) => {
		admin(locals.user);
		await cancelLoanInterest(parse({ year: id }, data).year);
		return { done: 'Intérêts courus annulés.' };
	})
};
