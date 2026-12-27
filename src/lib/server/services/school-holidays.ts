import { addDays, today as currentDay } from '#lib/domain/dates';
import { isEnabled } from '#lib/domain/modules';
import { readSchoolCalendar, type CalendarRecord } from '#lib/domain/school-holidays';
import { readConfig } from '../config';
import { db } from '../db';
import { BusinessError } from '../errors';
import { disabledModules } from '../organization';
import { config } from './push';

const everyDays = 30;

export const schoolHolidaysBetween = (from: string, to: string) =>
	db().schoolHoliday.findMany({
		where: { startDate: { lte: to }, endDate: { gte: from } },
		select: { zone: true, label: true, startDate: true, endDate: true },
		orderBy: [{ startDate: 'asc' }, { zone: 'asc' }]
	});

export async function schoolHolidaysStatus() {
	const { schoolHolidaysDay, schoolHolidaysError } = await config();
	return {
		day: schoolHolidaysDay,
		error: schoolHolidaysError,
		off: !readConfig().schoolCalendarUrl
	};
}

/** The school year under way, summer included, and the next two, those already published */
function schoolYears(today: string) {
	const year = Number(today.slice(0, 4)) - (today.slice(5, 7) < '09' ? 1 : 0);
	return [0, 1, 2].map((shift) => `${year + shift}-${year + shift + 1}`);
}

async function ask(url: string, today: string): Promise<CalendarRecord[]> {
	const list = (values: string[]) => values.map((value) => `"${value}"`).join(',');
	const query = new URLSearchParams({
		where: `annee_scolaire in (${list(schoolYears(today))}) and zones in (${list(['Zone A', 'Zone B', 'Zone C'])})`,
		group_by: 'description,population,start_date,end_date,zones,annee_scolaire',
		limit: '100'
	});
	const answer = await fetch(`${url}?${query}`, { signal: AbortSignal.timeout(10_000) });
	if (!answer.ok) throw new Error(`réponse ${answer.status}`);
	const { results } = (await answer.json()) as { results?: CalendarRecord[] };
	return Array.isArray(results) ? results : [];
}

/** Reads the official calendar; what is known stays when it cannot be read */
export async function refreshSchoolHolidays(today = currentDay()) {
	const url = readConfig().schoolCalendarUrl;
	if (!url) throw new BusinessError('La lecture du calendrier scolaire est coupée sur ce serveur.');
	await config();
	const remember = (data: { schoolHolidaysDay?: string; schoolHolidaysError: string }) =>
		db().pushConfig.update({ where: { id: 1 }, data });
	try {
		const periods = readSchoolCalendar(await ask(url, today));
		const first = periods[0]?.startDate;
		if (!first) throw new Error('aucune date reçue');
		await db().$transaction([
			db().schoolHoliday.deleteMany({ where: { startDate: { gte: first } } }),
			db().schoolHoliday.createMany({ data: periods })
		]);
		await remember({ schoolHolidaysDay: today, schoolHolidaysError: '' });
		return periods.length;
	} catch (error) {
		console.error('The school holidays could not be read', error);
		const reason = (error as Error).message.slice(0, 180);
		await remember({ schoolHolidaysError: `${today} : ${reason}` });
		throw new BusinessError(
			'Le calendrier scolaire n’a pas pu être lu. Les dates déjà connues sont gardées.'
		);
	}
}

/** Once a month, by the scheduled call of the evening. Never throws */
export async function refreshSchoolHolidaysIfDue(today = currentDay()) {
	try {
		if (!readConfig().schoolCalendarUrl) return;
		if (!isEnabled('/actions', await disabledModules())) return;
		const { schoolHolidaysDay } = await config();
		// A backup made before the first reading brings none back
		const known = (await db().schoolHoliday.count()) > 0;
		if (known && schoolHolidaysDay && addDays(schoolHolidaysDay, everyDays) > today) return;
		await refreshSchoolHolidays(today);
	} catch (error) {
		if (!(error instanceof BusinessError)) console.error(error);
	}
}

let tried = 0;

/** On the pages which show them, when they were never read; the page does not wait */
export function firstSchoolHolidays() {
	if (Date.now() - tried < 3_600_000) return;
	tried = Date.now();
	void refreshSchoolHolidaysIfDue();
}
