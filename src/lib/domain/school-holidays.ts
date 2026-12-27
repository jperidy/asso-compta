import { addDays, today } from './dates';
import { publicHolidays } from './worktime';

export const schoolZones = ['A', 'B', 'C'] as const;
export type SchoolZone = (typeof schoolZones)[number];

export interface SchoolPeriod {
	zone: string;
	label: string;
	startDate: string;
	/** Last day without school */
	endDate: string;
}

export interface CalendarRecord {
	description?: string | null;
	population?: string | null;
	start_date?: string | null;
	end_date?: string | null;
	zones?: string | null;
}

/**
 * The periods of the official calendar: times are in UTC, the end is the day school starts again,
 * teachers have their own dates, and a summer not decided yet only has its first day.
 */
export function readSchoolCalendar(records: CalendarRecord[]): SchoolPeriod[] {
	const periods = new Map<string, SchoolPeriod>();
	for (const { description, population, start_date, end_date, zones } of records) {
		const zone = schoolZones.find((name) => zones === `Zone ${name}`);
		const start = new Date(start_date ?? '');
		const end = new Date(end_date ?? '');
		if (!zone || !description || population === 'Enseignants') continue;
		if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
		const startDate = today(start);
		const back = today(end);
		const summer = /^Début des vacances d.été/i.test(description);
		const endDate = summer
			? `${startDate.slice(0, 4)}-08-31`
			: back > startDate
				? addDays(back, -1)
				: startDate;
		const key = `${zone}|${startDate}`;
		if ((periods.get(key)?.endDate ?? '') >= endDate) continue;
		const label = (summer ? 'Vacances d’Été' : description).replaceAll("'", '’').slice(0, 100);
		periods.set(key, { zone, label, startDate, endDate });
	}
	return [...periods.values()].sort(
		(a, b) => a.startDate.localeCompare(b.startDate) || a.zone.localeCompare(b.zone)
	);
}

export interface SchoolDay {
	label: string;
	zones: string[];
}

export function schoolOn(
	periods: SchoolPeriod[],
	date: string,
	zones: readonly string[] = schoolZones
): SchoolDay | null {
	const found = periods.filter(
		(one) => zones.includes(one.zone) && date >= one.startDate && date <= one.endDate
	);
	return found.length
		? { label: found[0]!.label, zones: [...new Set(found.map((one) => one.zone))].sort() }
		: null;
}

/** Vacances zones A, B */
export const schoolText = (day: SchoolDay | null) =>
	day ? `Vacances ${day.zones.length > 1 ? 'zones' : 'zone'} ${day.zones.join(', ')}` : '';

/** What the day is, said next to a date being chosen */
export function dayText(date: string, periods: SchoolPeriod[]) {
	const holiday = publicHolidays(Number(date.slice(0, 4))).get(date);
	const school = schoolOn(periods, date);
	const parts = [
		holiday && `Jour férié (${holiday})`,
		school &&
			`${school.label}, ${school.zones.length > 1 ? 'zones' : 'zone'} ${school.zones.join(', ')}`
	].filter(Boolean);
	if (parts.length) return `${parts.join('. ')}.`;
	// Outside what is known, silence would read as « no holidays »
	const first = periods.reduce((min, one) => (one.startDate < min ? one.startDate : min), '9');
	const last = periods.reduce((max, one) => (one.endDate > max ? one.endDate : max), '');
	return date >= first && date <= last ? 'Hors vacances scolaires et jours fériés.' : undefined;
}

/** The zones on holiday on the same dates read as one line */
export function groupPeriods(periods: SchoolPeriod[]) {
	const groups = new Map<string, SchoolPeriod & { zones: string[] }>();
	for (const one of periods) {
		const key = `${one.label}|${one.startDate}|${one.endDate}`;
		const group = groups.get(key);
		if (group) group.zones.push(one.zone);
		else groups.set(key, { ...one, zones: [one.zone] });
	}
	return [...groups].map(([id, { label, startDate, endDate, zones }]) => ({
		id,
		label,
		startDate,
		endDate,
		zones: `${zones.length > 1 ? 'zones' : 'zone'} ${zones.join(', ')}`
	}));
}
