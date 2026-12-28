import { today } from '#lib/domain/dates';
import { isMonth, nextMonth, previousMonth } from '#lib/domain/payroll';
import { monthTitle, payrollMonth } from '#lib/server/services/payroll';
import { directorOnly } from '#lib/server/worktime-pages';

export const load = async ({ locals, url }) => {
	await directorOnly(locals.user);
	const asked = url.searchParams.get('mois') ?? '';
	const month = isMonth(asked) ? asked : today().slice(0, 7);
	const [before, after] = [previousMonth(month), nextMonth(month)];
	return {
		month,
		title: monthTitle(month),
		before: { month: before, title: monthTitle(before) },
		after: { month: after, title: monthTitle(after) },
		sheets: (await payrollMonth(month)).map(
			({ employee, closedOn, changes, missing, planned, lines }) => ({
				...employee,
				closedOn,
				changes: changes.length,
				missing,
				planned,
				hours: lines.find((line) => line.label === 'Heures travaillées')?.value ?? ''
			})
		)
	};
};
