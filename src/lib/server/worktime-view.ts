import { addDays, isIsoDate, today } from '#lib/domain/dates';
import { pickCell, weekStart } from '#lib/domain/worktime';
import { error } from '@sveltejs/kit';
import { canEnterTime, daysOf, enterDays, listEmployees, yearOf } from './services/worktime';
import { employeeFor, reader, yearParam } from './worktime-pages';
import type { Reader } from './services/worktime';

/** What the calendar of one person shows; the same for the team page of a person and for "Mes heures" */
export async function employeeView(user: Reader | null, id: string, url: URL) {
	const { access, employee } = await employeeFor(user, id, 'read');
	const now = today();
	const asked = url.searchParams.get('vue');
	const view = asked === 'mois' || asked === 'semaine' ? asked : 'annee';

	const day = url.searchParams.get('du') ?? '';
	const from = weekStart(isIsoDate(day) ? day : now);
	const wanted = url.searchParams.get('mois') ?? '';
	let month = isIsoDate(`${wanted}-01`) ? wanted : '';
	// A week belongs to the year of its Thursday
	const year =
		view === 'semaine'
			? Number(addDays(from, 3).slice(0, 4))
			: view === 'mois' && month
				? Number(month.slice(0, 4))
				: yearParam(url);
	month ||= now.startsWith(`${year}-`) ? now.slice(0, 7) : `${year}-01`;

	const report = (await yearOf(employee.id, year))!;
	const to = addDays(from, 6);
	const colleagues =
		view === 'semaine' && access.board
			? (await listEmployees()).filter((one) => one.active && one.id !== employee.id)
			: [];
	return {
		access,
		view: view as 'annee' | 'mois' | 'semaine',
		year,
		month,
		from,
		today: now,
		canEnter: canEnterTime(access, employee.id),
		report,
		days:
			view === 'semaine'
				? await daysOf(employee.id, from, to)
				: await daysOf(employee.id, `${year}-01-01`, `${year}-12-31`),
		others: await Promise.all(
			colleagues.map(async ({ id, name }) => ({ id, name, days: await daysOf(id, from, to) }))
		)
	};
}

/** Writes the cells of the calendar form; returns how many days changed */
export async function enterFromForm(user: Reader, data: FormData) {
	const access = await reader(user);
	const cells = [];
	for (const [name, shown] of data) {
		const field = /^was-(\d+)-(\d{4}-\d{2}-\d{2})$/.exec(name);
		if (!field) continue;
		const key = `${field[1]}-${field[2]}`;
		const list = data.get(`abs-${key}`);
		const value = pickCell(
			String(shown),
			String(data.get(`cell-${key}`) ?? shown),
			list === null ? null : String(list)
		);
		if (value === undefined) continue;
		const employeeId = Number(field[1]);
		if (!canEnterTime(access, employeeId)) error(403, 'Vous ne pouvez pas saisir ces heures.');
		cells.push({ employeeId, date: field[2]!, value });
	}
	return enterDays(cells, { name: user.name, director: access.director });
}
