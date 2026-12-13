import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { applyAdjustment, proposeAdjustment } from '#lib/server/services/worktime';
import { employeeFor, yearParam } from '#lib/server/worktime-pages';

export const load = async ({ locals, params, url }) => {
	const { employee } = await employeeFor(locals.user, params.id, 'director');
	const year = yearParam(url);
	const { days, ...proposal } = (await proposeAdjustment(employee.id, year))!;
	return { year, open: days.length, proposal };
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'director');
		const year = Number(data.get('year'));
		await applyAdjustment(employee.id, year);
		redirectWith(cookies, `/temps/${employee.id}?annee=${year}`, 'Prévisionnel ajusté.');
	})
};
