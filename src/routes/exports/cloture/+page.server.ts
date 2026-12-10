import { error, redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, id, parse, text } from '#lib/server/forms';
import { closeFiscalYear, closingChecklist } from '#lib/server/services/closing';
import { listFiscalYears } from '#lib/server/services/ledger';

async function yearFor(param: string | null, role?: string) {
	if (role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
	const year = (await listFiscalYears()).find((y) => String(y.id) === param);
	if (!year) redirect(303, '/exports');
	if (year.closed) redirect(303, `/exports?exercice=${year.id}`);
	return year;
}

export const load = async ({ url, locals }) => {
	const year = await yearFor(url.searchParams.get('exercice'), locals.user?.role);
	return { year, checklist: await closingChecklist(year.id) };
};

export const actions = {
	default: action(async (data, { locals, cookies }) => {
		if (locals.user?.role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
		const { year, confirmation } = parse({ year: id, confirmation: text }, data);
		await closeFiscalYear(year, confirmation);
		redirectWith(cookies, `/exports?exercice=${year}`, 'Exercice clôturé.');
	})
};
