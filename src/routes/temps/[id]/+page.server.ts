import { today } from '#lib/domain/dates';
import { canEnterTime, yearOf } from '#lib/server/services/worktime';
import { employeeFor, yearParam } from '#lib/server/worktime-pages';

export const load = async ({ locals, params, url }) => {
	const { access, employee } = await employeeFor(locals.user, params.id, 'read');
	const year = yearParam(url);
	return {
		access,
		year,
		today: today(),
		canEnter: canEnterTime(access, employee.id),
		report: (await yearOf(employee.id, year))!
	};
};
