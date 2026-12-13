import { checkbox, action, date, parse } from '#lib/server/forms';
import { applyPattern, listEmployees } from '#lib/server/services/worktime';
import { directorOnly, duration, yearParam } from '#lib/server/worktime-pages';

export const load = async ({ locals, url }) => {
	await directorOnly(locals.user);
	return {
		year: yearParam(url),
		employees: (await listEmployees())
			.filter((employee) => employee.active)
			.map(({ id, name }) => ({ id, name }))
	};
};

export const actions = {
	default: action(async (data, { locals }) => {
		await directorOnly(locals.user);
		const input = parse({ from: date, to: date, skipHolidays: checkbox }, data);
		const count = await applyPattern({
			...input,
			employeeIds: data.getAll('employee').map(Number),
			week: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'].map(
				(day, index) => duration(data, `day${index}`, day) ?? 0
			)
		});
		return { done: `${count} jours planifiés.` };
	})
};
