import { addDays, isIsoDate, today } from '#lib/domain/dates';
import { publicHolidays, weekStart } from '#lib/domain/worktime';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { daysOf, saveDays, yearOf } from '#lib/server/services/worktime';
import { duration, employeeFor } from '#lib/server/worktime-pages';

export const load = async ({ locals, params, url }) => {
	const { access, employee } = await employeeFor(locals.user, params.id, 'enter');
	const asked = url.searchParams.get('du') ?? '';
	const from = weekStart(isIsoDate(asked) ? asked : today());
	const days = await daysOf(employee.id, from, addDays(from, 6));
	const holidays = publicHolidays(Number(from.slice(0, 4)));
	const next = publicHolidays(Number(addDays(from, 6).slice(0, 4)));
	const report = (await yearOf(employee.id, Number(addDays(from, 3).slice(0, 4))))!;
	return {
		employee,
		director: access.director,
		from,
		days: days.map((day) => ({
			...day,
			holiday: holidays.get(day.date) ?? next.get(day.date) ?? ''
		})),
		alerts: report.alerts.filter((alert) => alert.date >= from && alert.date <= addDays(from, 6))
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const { access, employee } = await employeeFor(locals.user, params.id!, 'enter');
		const from = weekStart(String(data.get('from')));
		const entries = Array.from({ length: 7 }, (_, index) => {
			const date = addDays(from, index);
			const name = date.split('-').reverse().join('/');
			return {
				date,
				workedMinutes: duration(data, `worked-${date}`, `Heures faites le ${name}`),
				plannedMinutes: duration(data, `planned-${date}`, `Heures prévues le ${name}`) ?? 0,
				absence: ['LEAVE', 'SICK', 'HOLIDAY', 'OTHER'].includes(String(data.get(`absence-${date}`)))
					? String(data.get(`absence-${date}`))
					: ''
			};
		});
		// Only the director changes what was planned
		await saveDays(employee.id, entries, { planned: access.director });
		redirectWith(cookies, `/temps/${employee.id}/semaine?du=${from}`, 'Semaine enregistrée.');
	})
};
