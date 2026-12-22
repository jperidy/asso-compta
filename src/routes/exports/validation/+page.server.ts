import { isAdmin } from '#lib/domain/permissions';
import { error, redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, required, text } from '#lib/server/forms';
import { listFiscalYears } from '#lib/server/services/ledger';
import { listReviews, recordReview } from '#lib/server/services/review';

async function yearFor(param: string | null, user?: { access: string } | null) {
	if (!isAdmin(user)) error(403, 'Réservé aux administrateurs.');
	const years = await listFiscalYears();
	const year = param ? years.find((item) => String(item.id) === param) : years[0];
	if (!year) redirect(303, '/exports');
	return year;
}

export const load = async ({ url, locals }) => {
	const year = await yearFor(url.searchParams.get('exercice'), locals.user);
	return { year, reviews: await listReviews(year.id), today: today() };
};

export const actions = {
	default: action(async (data, { url, locals, cookies }) => {
		const year = await yearFor(url.searchParams.get('exercice'), locals.user);
		const input = parse({ reviewedOn: date, reviewer: required, remark: text }, data);
		await recordReview(year.id, input);
		redirectWith(
			cookies,
			cameFrom(data, `/exports/cloture?exercice=${year.id}`),
			'Validation du cabinet enregistrée.'
		);
	})
};
