import { addDays } from './dates';

/** Durations are integers, in minutes */
export const conventions = {
	SPORT: 'Sport (IDCC 2511)',
	OTHER: 'Autre convention (aucune règle contrôlée)'
} as const;

export const contractKinds = {
	CDI: 'CDI',
	CDD: 'CDD',
	SEASONAL: 'Saisonnier',
	APPRENTICE: 'Apprentissage',
	OTHER: 'Autre contrat'
} as const;

export const absences = {
	'': 'Aucune',
	LEAVE: 'Congé payé',
	SICK: 'Arrêt maladie',
	HOLIDAY: 'Férié chômé ou repos',
	OTHER: 'Autre absence'
} as const;

export const compensations = { REST: 'Repos compensateur', PAY: 'Paiement' } as const;

export type Convention = keyof typeof conventions;
export type ContractKind = keyof typeof contractKinds;
export type Absence = keyof typeof absences;
export type Compensation = keyof typeof compensations;

/**
 * Sport convention, articles 5.1.3 and 5.2.3: 1 575 hours and the solidarity day, weeks from 0 to 48
 * hours. See docs/accounting.md for the sources.
 */
export const sport = {
	annualMinutes: 1582 * 60,
	fullWeekMinutes: 35 * 60,
	dayMinutes: 10 * 60,
	exceptionalDayMinutes: 12 * 60,
	longDaysPerWeek: 2,
	longDaysPerMonth: 3,
	longDaysPerYear: 12,
	weekMinutes: 48 * 60,
	fullWeeksPerYear: 14,
	highWeekMinutes: 41 * 60,
	consecutiveHighWeeks: 8,
	lowWeeksBetween: 2,
	averagedWeeks: 12,
	averageMinutes: 44 * 60,
	overtimeContingentMinutes: 70 * 60,
	leaveDays: 25
};

export interface Contract {
	kind: string;
	convention: string;
	startDate: string;
	/** Empty while the contract has no end */
	endDate: string;
	weeklyMinutes: number;
	annualMinutes: number;
	modulated: boolean;
	leaveDays: number;
}

export interface Day {
	date: string;
	plannedMinutes: number;
	/** Null until the day has been entered */
	workedMinutes: number | null;
	absence: string;
}

/** 7, 7,5, 7h30 and 7:30 all mean the same; null when empty, undefined when it cannot be read */
export function parseDuration(value: string, maxHours = 24): number | null | undefined {
	const text = value.trim().toLowerCase().replace(/\s/g, '');
	if (!text) return null;
	const clock = /^(\d{1,2})[h:](\d{2})?$/.exec(text);
	const decimal = /^(\d{1,2})([.,](\d{1,2}))?$/.exec(text);
	const minutes = clock
		? Number(clock[1]) * 60 + Number(clock[2] ?? 0)
		: decimal
			? Math.round(Number(text.replace(',', '.')) * 60)
			: undefined;
	if (minutes === undefined || minutes > maxHours * 60 || (clock && Number(clock[2] ?? 0) > 59)) {
		return undefined;
	}
	return minutes;
}

export function formatDuration(minutes: number) {
	const size = Math.abs(Math.round(minutes));
	const rest = size % 60;
	return `${minutes < 0 && size ? '-' : ''}${Math.floor(size / 60)} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

export const formatGap = (minutes: number) => `${minutes > 0 ? '+' : ''}${formatDuration(minutes)}`;

const weekday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The Monday of the week of a day */
export const weekStart = (date: string) => addDays(date, -weekday(date));

/** ISO 8601 week number: the week of a year's first Thursday is the first one */
export function weekNumber(date: string) {
	const thursday = addDays(weekStart(date), 3);
	const first = `${thursday.slice(0, 4)}-01-01`;
	return Math.floor((Date.parse(thursday) - Date.parse(first)) / (7 * 86_400_000)) + 1;
}

export function datesBetween(from: string, to: string) {
	const dates: string[] = [];
	for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
	return dates;
}

/** Easter Sunday, Gregorian calendar (Meeus' algorithm) */
function easter(year: number) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const h = (19 * a + b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 15) % 30;
	const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** The eleven public holidays of mainland France (Code du travail, article L3133-1) */
export function publicHolidays(year: number) {
	const sunday = easter(year);
	return new Map(
		[
			[`${year}-01-01`, 'Jour de l’an'],
			[addDays(sunday, 1), 'Lundi de Pâques'],
			[`${year}-05-01`, 'Fête du travail'],
			[`${year}-05-08`, 'Victoire 1945'],
			[addDays(sunday, 39), 'Ascension'],
			[addDays(sunday, 50), 'Lundi de Pentecôte'],
			[`${year}-07-14`, 'Fête nationale'],
			[`${year}-08-15`, 'Assomption'],
			[`${year}-11-01`, 'Toussaint'],
			[`${year}-11-11`, 'Armistice 1918'],
			[`${year}-12-25`, 'Noël']
		].sort(([a], [b]) => a!.localeCompare(b!)) as [string, string][]
	);
}

const yearDays = (year: number) => datesBetween(`${year}-01-01`, `${year}-12-31`).length;

/** The share of a year a contract covers */
function covered(contract: Contract, year: number) {
	const from = contract.startDate > `${year}-01-01` ? contract.startDate : `${year}-01-01`;
	const end = contract.endDate || `${year}-12-31`;
	const to = end < `${year}-12-31` ? end : `${year}-12-31`;
	return from > to ? 0 : datesBetween(from, to).length / yearDays(year);
}

/** Hours owed and leave earned over a year, whatever the number of contracts */
export function yearRights(contracts: Contract[], year: number) {
	let annualMinutes = 0;
	let leave = 0;
	for (const contract of contracts) {
		const share = covered(contract, year);
		annualMinutes += contract.annualMinutes * share;
		leave += contract.leaveDays * share;
	}
	return { annualMinutes: Math.round(annualMinutes / 60) * 60, leaveDays: Math.round(leave) };
}

export const contractOn = (contracts: Contract[], date: string) =>
	contracts.find(
		(contract) => contract.startDate <= date && (!contract.endDate || date <= contract.endDate)
	);

/** Planned hours of a day of leave or holiday are not owed; those of a sick day count as done */
export const plannedOf = (day: Day) =>
	day.absence && day.absence !== 'SICK' ? 0 : day.plannedMinutes;

export const doneOf = (day: Day) =>
	day.absence === 'SICK' ? day.plannedMinutes : (day.workedMinutes ?? 0);

/**
 * What a day weighs over the year: what was done once entered, what is planned until then, so that a
 * day nobody has entered yet does not free hours to be done later.
 */
export const expectedOf = (day: Day) =>
	day.absence !== 'SICK' && day.workedMinutes !== null ? day.workedMinutes : plannedOf(day);

const sum = <T>(list: T[], value: (item: T) => number) =>
	list.reduce((total, item) => total + value(item), 0);

export interface Totals {
	plannedMinutes: number;
	doneMinutes: number;
	/** Over the entered days only: the others have nothing to compare yet */
	gapMinutes: number;
}

export const totals = (days: Day[]): Totals => ({
	plannedMinutes: sum(days, plannedOf),
	doneMinutes: sum(days, doneOf),
	gapMinutes: sum(
		days.filter((day) => day.workedMinutes !== null),
		(day) => day.workedMinutes! - plannedOf(day)
	)
});

export function groupBy(days: Day[], key: (day: Day) => string) {
	const groups = new Map<string, Day[]>();
	for (const day of days) groups.set(key(day), [...(groups.get(key(day)) ?? []), day]);
	return [...groups].map(([name, list]) => ({ key: name, days: list, ...totals(list) }));
}

export interface Alert {
	level: 'error' | 'warning';
	date: string;
	text: string;
}

const french = (date: string) => date.split('-').reverse().join('/');

/**
 * Checks what was done, then what is planned, against the convention. Rest between two days and the
 * span of a day need start and end times, which are not recorded.
 */
export function checkRules(days: Day[], contracts: Contract[]) {
	const alerts: Alert[] = [];
	const alert = (level: Alert['level'], date: string, text: string) =>
		alerts.push({ level, date, text });
	const sorted = [...days]
		.filter((day) => contractOn(contracts, day.date)?.convention === 'SPORT')
		.sort((a, b) => a.date.localeCompare(b.date));

	const long = sorted.filter((day) => expectedOf(day) > sport.dayMinutes);
	for (const day of long) {
		const minutes = expectedOf(day);
		if (minutes > sport.exceptionalDayMinutes) {
			alert('error', day.date, `${formatDuration(minutes)} le ${french(day.date)} : 12 h au plus`);
		} else {
			alert(
				'warning',
				day.date,
				`${formatDuration(minutes)} le ${french(day.date)} : au-delà de 10 h, à titre exceptionnel`
			);
		}
	}
	const tooMany = (key: (date: string) => string, limit: number, period: string) => {
		for (const group of groupBy(long, (day) => key(day.date))) {
			if (group.days.length <= limit) continue;
			alert(
				'error',
				group.days[0]!.date,
				`${group.days.length} journées de plus de 10 h ${period} : ${limit} au plus`
			);
		}
	};
	tooMany(weekStart, sport.longDaysPerWeek, 'dans la même semaine');
	tooMany((date) => date.slice(0, 7), sport.longDaysPerMonth, 'dans le même mois');
	tooMany((date) => date.slice(0, 4), sport.longDaysPerYear, 'dans l’année');

	const weeks = groupBy(sorted, (day) => weekStart(day.date)).map((week) => ({
		start: week.key,
		minutes: sum(week.days, (day) => expectedOf(day)),
		worked: week.days.filter((day) => expectedOf(day) > 0).length,
		contract: contractOn(contracts, week.days[0]!.date)!
	}));
	const name = (start: string) => `semaine du ${french(start)}`;

	let high = 0;
	let low = sport.lowWeeksBetween;
	let full = 0;
	for (const [index, week] of weeks.entries()) {
		const hours = formatDuration(week.minutes);
		if (week.worked > 6) {
			alert('error', week.start, `7 jours travaillés, ${name(week.start)} : un repos est dû`);
		}
		if (week.minutes > sport.weekMinutes) {
			alert('error', week.start, `${hours}, ${name(week.start)} : 48 h au plus`);
		}
		if (!week.contract.modulated) {
			if (week.minutes > week.contract.weeklyMinutes) {
				alert(
					'warning',
					week.start,
					`${hours}, ${name(week.start)} : au-delà des ${formatDuration(week.contract.weeklyMinutes)} du contrat`
				);
			}
			continue;
		}
		if (week.minutes >= sport.weekMinutes && ++full === sport.fullWeeksPerYear + 1) {
			alert('error', week.start, 'Plus de 14 semaines à 48 h dans l’année');
		}
		if (week.minutes >= sport.highWeekMinutes) {
			if (!high && low < sport.lowWeeksBetween) {
				alert(
					'warning',
					week.start,
					`Moins de 2 semaines à 35 h ou moins avant la ${name(week.start)}, de nouveau haute`
				);
			}
			high++;
			low = 0;
			if (high === sport.consecutiveHighWeeks + 1) {
				alert('error', week.start, `Plus de 8 semaines hautes de suite à la ${name(week.start)}`);
			}
		} else {
			if (week.minutes <= sport.fullWeekMinutes) low++;
			high = 0;
		}
		const window = weeks.slice(Math.max(0, index - sport.averagedWeeks + 1), index + 1);
		if (window.length === sport.averagedWeeks) {
			const average = sum(window, (item) => item.minutes) / sport.averagedWeeks;
			const already = alerts.some((item) => item.text.startsWith('Moyenne'));
			if (average > sport.averageMinutes && !already) {
				alert(
					'error',
					week.start,
					`Moyenne de ${formatDuration(average)} sur les 12 semaines finissant la ${name(week.start)} : 44 h au plus`
				);
			}
		}
	}
	return alerts.sort((a, b) => a.date.localeCompare(b.date));
}

/** A repeated week: the minutes planned from Monday to Sunday */
export function patternDays(
	from: string,
	to: string,
	week: number[],
	skip: (date: string) => boolean = () => false
) {
	return datesBetween(from, to).map((date) => ({
		date,
		plannedMinutes: skip(date) ? 0 : (week[weekday(date)] ?? 0)
	}));
}

const step = 15;

/**
 * Shares what is still owed between the planned days to come, in proportion to what they held, by
 * quarters of an hour. No day goes beyond ten hours unless it already did.
 */
export function rebalance(days: { date: string; plannedMinutes: number }[], targetMinutes: number) {
	const current = sum(days, (day) => day.plannedMinutes);
	if (!current) return days;
	const cap = (day: { plannedMinutes: number }) => Math.max(sport.dayMinutes, day.plannedMinutes);
	const target = Math.max(0, Math.floor(targetMinutes / step) * step);
	const result = days.map((day) => ({
		...day,
		plannedMinutes: Math.min(
			cap(day),
			Math.floor((day.plannedMinutes * target) / current / step) * step
		),
		cap: cap(day)
	}));
	let left = target - sum(result, (day) => day.plannedMinutes);
	while (left >= step) {
		const open = result.filter((day) => day.plannedMinutes + step <= day.cap);
		if (!open.length) break;
		for (const day of open) {
			if (left < step) break;
			day.plannedMinutes += step;
			left -= step;
		}
	}
	return result.map(({ date, plannedMinutes }) => ({ date, plannedMinutes }));
}
