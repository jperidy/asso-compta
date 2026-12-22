import { isAdmin } from '#lib/domain/permissions';
import { error, redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, text } from '#lib/server/forms';
import { closeFiscalYear, closingChecklist } from '#lib/server/services/closing';
import { listFiscalYears } from '#lib/server/services/ledger';

async function yearFor(param: string | null, user?: { access: string } | null) {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
	const years = await listFiscalYears();
	// Without a year (the « Clôture » tab): the oldest one still open, which is the next to close
	const year = param
		? years.find((y) => String(y.id) === param)
		: [...years].reverse().find((y) => !y.closed);
	if (!year) redirect(303, '/exports');
	if (year.closed) redirect(303, `/exports?exercice=${year.id}`);
	return year;
}

export const load = async ({ url, locals }) => {
	const year = await yearFor(url.searchParams.get('exercice'), locals.user);
	return { year, checklist: await closingChecklist(year.id) };
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		if (!isAdmin(locals.user)) error(403, 'Réservé aux administrateurs.');
		const { year, confirmation } = parse({ year: id, confirmation: text }, data);
		await closeFiscalYear(year, confirmation);
		redirectWith(cookies, `/exports?exercice=${year}`, 'Exercice clôturé.');
	})
};
