import { z } from 'zod';
import { action, date, id, parse, text } from '#lib/server/forms';
import { declareOvertime, removeOvertime, yearOf } from '#lib/server/services/worktime';
import { duration, employeeFor, yearParam } from '#lib/server/worktime-pages';

export const load = async ({ locals, params, url }) => {
	const { employee } = await employeeFor(locals.user, params.id, 'board');
	const year = yearParam(url);
	return { year, report: (await yearOf(employee.id, year))! };
};

export const actions = {
	add: action(async (data, { locals, params }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'board');
		const input = parse({ date, compensation: z.enum(['REST', 'PAY']), reason: text }, data);
		await declareOvertime(
			{ employeeId: employee.id, ...input, minutes: duration(data, 'hours', 'Heures', 99) ?? 0 },
			locals.user!.name
		);
		return { done: 'Heures supplémentaires déclarées.' };
	}),
	remove: action(async (data, { locals, params }) => {
		const { employee } = await employeeFor(locals.user, params.id!, 'board');
		await removeOvertime(employee.id, parse({ overtime: id }, data).overtime);
		return { done: 'Déclaration retirée.' };
	})
};
