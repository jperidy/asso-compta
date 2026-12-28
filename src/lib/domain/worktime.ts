import { addDays, formatDate } from './dates';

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

/** A day off or a public holiday not worked is no leave */
export const isLeave = (absence: string) => absence !== '' && absence !== 'HOLIDAY';
export type Compensation = keyof typeof compensations;

/** Article 7.1.1: the legal period unless the contract sets another */
export const leavePeriods = {
	6: 'Du 1er juin au 31 mai (convention du sport)',
	1: 'Année civile',
	9: 'Année scolaire, à partir du 1er septembre'
} as const;

/**
 * Sport convention, articles 5.1.3 and 5.2: 1 575 hours and the solidarity day, weeks from 0 to 48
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
	leaveDays: 25,
	apprenticeDayMinutes: 8 * 60,
	/** Without modulation: how many weeks may reach 44 hours, and how many in a row */
	busyWeekMinutes: 44 * 60,
	busyWeeksPerYear: 15,
	consecutiveBusyWeeks: 4,
	/** Modulated part time: a week stays within a third of the contract, and below full time */
	partTimeSwing: 1 / 3,
	partTimeDayMinutes: 2 * 60,
	partTimeMonthMinutes: 28 * 60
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
	leaveStartMonth: number;
	/** Days worked in a week: 5, or 6 when Saturday is a working day */
	workDays: number;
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

/** Where the year ends against the hours owed, in words */
export const gapText = (gap: number) =>
	gap > 0
		? `${formatDuration(gap)} de trop`
		: gap < 0
			? `il manque ${formatDuration(-gap)}`
			: 'pile le forfait';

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

interface Period {
	from: string;
	to: string;
}

/** The share of a period of one year a contract covers */
function covered(contract: Contract, period: Period) {
	const from = contract.startDate > period.from ? contract.startDate : period.from;
	const to = contract.endDate && contract.endDate < period.to ? contract.endDate : period.to;
	return from > to
		? 0
		: datesBetween(from, to).length / datesBetween(period.from, period.to).length;
}

const calendarYear = (year: number) => ({ from: `${year}-01-01`, to: `${year}-12-31` });

/** The leave period, starting the first of a month, that holds a day */
export function leavePeriod(startMonth: number, date: string): Period {
	const month = String(startMonth).padStart(2, '0');
	const year = Number(date.slice(0, 4)) - (date.slice(5, 7) < month ? 1 : 0);
	return { from: `${year}-${month}-01`, to: addDays(`${year + 1}-${month}-01`, -1) };
}

/** Hours owed over a calendar year, whatever the number of contracts */
export function annualMinutes(contracts: Contract[], year: number) {
	const period = calendarYear(year);
	const owed = sum(contracts, (contract) => contract.annualMinutes * covered(contract, period));
	return Math.round(owed / 60) * 60;
}

/** Leave of a full year: 25 working days over five days a week, 30 over six (L3141-3 and L3141-4 count 2.5 working days a month) */
export const leaveDaysFor = (workDays: number) => (workDays === 6 ? 30 : 25);

/** Days of leave of a leave period */
export const leaveEntitlement = (contracts: Contract[], period: Period) =>
	Math.round(sum(contracts, (contract) => contract.leaveDays * covered(contract, period)));

export interface LeaveBalance {
	/** Hundredths of a day, below zero when more was taken than earned */
	leaveBalanceHundredths: number;
	/** Empty when nothing was carried over */
	leaveBalanceDate: string;
}

/**
 * The days a leave period can give, and the day after which leave uses them up. A balance carried
 * over replaces the count in the period it falls in; on the last day of one, it also adds to the next
 */
export function leaveRights(contracts: Contract[], balance: LeaveBalance, period: Period) {
	const { leaveBalanceDate: date, leaveBalanceHundredths } = balance;
	const earned = leaveEntitlement(contracts, period);
	const eve = addDays(period.from, -1);
	if (!date || date < eve || date > period.to) return { days: earned, carried: null };
	const carried = leaveBalanceHundredths / 100;
	const days = date === eve ? (earned * 100 + leaveBalanceHundredths) / 100 : carried;
	return { days, carried: { date, days: carried, earned: date === eve ? earned : 0 } };
}

export const formatDays = (days: number) =>
	`${days.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replace('-', '−')} ${Math.abs(days) < 2 ? 'jour' : 'jours'}`;

/** Where the days left come from, in one or two sentences */
export function leaveText(report: {
	leaveDays: number;
	leaveTaken: number;
	leavePlanned: number;
	leavePeriod: Period;
	leaveCarried: { date: string; days: number; earned: number } | null;
}) {
	const { leaveCarried: carried, leavePeriod: period } = report;
	const used = `${report.leaveTaken} pris, ${report.leavePlanned} prévus`;
	const until = `au ${formatDate(period.to)}`;
	if (!carried) return `${used} sur ${report.leaveDays}, du ${formatDate(period.from)} ${until}`;
	const base = `olde repris au ${formatDate(carried.date)} : ${formatDays(carried.days)}`;
	return carried.earned
		? `${used}, du ${formatDate(period.from)} ${until}. ${formatDays(carried.earned)} acquis, s${base}`
		: `${used} depuis, jusqu’${until}. S${base}`;
}

export const contractOn = (contracts: Contract[], date: string) =>
	contracts.find(
		(contract) => contract.startDate <= date && (!contract.endDate || date <= contract.endDate)
	);

/** Whether the evening reminder goes out: hours were expected and nothing was entered, and no leave or day off */
export const needsReminder = (day: Day, enabled: boolean) =>
	enabled && !day.absence && day.plannedMinutes > 0 && day.workedMinutes === null;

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

/**
 * In modulated time, sick leave lowers the yearly overtime threshold by the average week and not by
 * the hours that were planned (Cass. soc., 3 June 2026, n° 24-19.545). What to add to the planned
 * hours of sick days to weigh them that way.
 */
export function sickShift(days: Day[], contracts: Contract[]) {
	const sick = days.filter((day) => day.absence === 'SICK' && day.plannedMinutes > 0);
	return sum(
		groupBy(sick, (day) => weekStart(day.date)),
		(week) => {
			const contract = contractOn(contracts, week.days[0]!.date);
			if (!contract?.modulated) return 0;
			const average = Math.min(
				contract.weeklyMinutes,
				Math.round((week.days.length * contract.weeklyMinutes) / contract.workDays)
			);
			return average - sum(week.days, (day) => day.plannedMinutes);
		}
	);
}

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

	const apprentice = (day: Day) => contractOn(contracts, day.date)!.kind === 'APPRENTICE';
	for (const day of sorted) {
		if (apprentice(day) && expectedOf(day) > sport.apprenticeDayMinutes) {
			alert(
				'error',
				day.date,
				`${formatDuration(expectedOf(day))} le ${french(day.date)} : 8 h au plus pour un apprenti`
			);
		}
	}
	const long = sorted.filter((day) => !apprentice(day) && expectedOf(day) > sport.dayMinutes);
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
		// A week cut by the year, or holding leave or a holiday, is short for a good reason
		whole:
			week.days.length === 7 &&
			week.days.every(
				(day) => !day.absence && !publicHolidays(Number(day.date.slice(0, 4))).has(day.date)
			),
		contract: contractOn(contracts, week.days[0]!.date)!
	}));
	const name = (start: string) => `semaine du ${french(start)}`;

	let high = 0;
	let low = sport.lowWeeksBetween;
	let full = 0;
	let busy = 0;
	let busyInARow = 0;
	for (const [index, week] of weeks.entries()) {
		const hours = formatDuration(week.minutes);
		if (week.worked > 6) {
			alert('error', week.start, `7 jours travaillés, ${name(week.start)} : un repos est dû`);
		}
		if (week.minutes > sport.weekMinutes) {
			alert('error', week.start, `${hours}, ${name(week.start)} : 48 h au plus`);
		}
		if (!week.contract.modulated) {
			if (week.minutes >= sport.busyWeekMinutes) {
				if (++busy === sport.busyWeeksPerYear + 1) {
					alert('error', week.start, 'Plus de 15 semaines à 44 h ou plus dans l’année');
				}
				busyInARow++;
			} else {
				busyInARow = 0;
			}
			if (
				busyInARow === sport.consecutiveBusyWeeks &&
				(weeks[index + 1]?.minutes ?? 0) > sport.fullWeekMinutes
			) {
				const next = weeks[index + 1]!.start;
				alert('error', next, `Après 4 semaines à 44 h, la ${name(next)} est de 35 h au plus`);
			}
			if (week.minutes > week.contract.weeklyMinutes) {
				alert(
					'warning',
					week.start,
					`${hours}, ${name(week.start)} : au-delà des ${formatDuration(week.contract.weeklyMinutes)} du contrat`
				);
			}
			continue;
		}
		const agreed = week.contract.weeklyMinutes;
		if (agreed < sport.fullWeekMinutes) {
			const highest = Math.round(agreed * (1 + sport.partTimeSwing));
			const lowest = Math.round(agreed * (1 - sport.partTimeSwing));
			if (week.minutes >= sport.fullWeekMinutes) {
				alert(
					'error',
					week.start,
					`${hours}, ${name(week.start)} : un temps partiel reste sous 35 h`
				);
			} else if (week.minutes > highest) {
				alert(
					'error',
					week.start,
					`${hours}, ${name(week.start)} : ${formatDuration(highest)} au plus à temps partiel modulé`
				);
			} else if (week.whole && week.minutes > 0 && week.minutes < lowest) {
				alert(
					'warning',
					week.start,
					`${hours}, ${name(week.start)} : ${formatDuration(lowest)} au moins à temps partiel modulé`
				);
			}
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
	const partTime = sorted.filter((day) => {
		const contract = contractOn(contracts, day.date)!;
		return contract.modulated && contract.weeklyMinutes < sport.fullWeekMinutes;
	});
	for (const day of partTime) {
		const minutes = expectedOf(day);
		if (minutes > 0 && minutes < sport.partTimeDayMinutes) {
			alert(
				'error',
				day.date,
				`${formatDuration(minutes)} le ${french(day.date)} : 2 h au moins à temps partiel modulé`
			);
		}
	}
	for (const month of groupBy(partTime, (day) => day.date.slice(0, 7))) {
		const minutes = sum(month.days, (day) => expectedOf(day));
		const complete = month.days.length >= 28 && month.days.every((day) => !day.absence);
		if (complete && minutes > 0 && minutes < sport.partTimeMonthMinutes) {
			const [year, number] = month.key.split('-');
			alert(
				'warning',
				month.days[0]!.date,
				`${formatDuration(minutes)} en ${number}/${year} : 28 h au moins par mois à temps partiel modulé`
			);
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

const absenceLetters = { C: 'LEAVE', M: 'SICK', F: 'HOLIDAY', A: 'OTHER' } as const;

export const absenceLetter = (absence: string) =>
	Object.entries(absenceLetters).find(([, code]) => code === absence)?.[0] ?? '';

/** The hours as typed in a cell of the calendar: 7 or 7h30 */
export const cellHours = (minutes: number) =>
	`${Math.floor(minutes / 60)}${minutes % 60 ? `h${String(minutes % 60).padStart(2, '0')}` : ''}`;

/**
 * What a cell of the calendar shows. A day to come holds what is planned; a day that has arrived only
 * holds what someone entered, so that the plan does not suggest the answer.
 */
export function cellText(day: Day, today: string) {
	if (day.absence) return absenceLetter(day.absence);
	if (day.date > today) return day.plannedMinutes ? cellHours(day.plannedMinutes) : '';
	return day.workedMinutes === null ? '' : cellHours(day.workedMinutes);
}

export type CellState = 'done' | 'todo' | 'today' | 'planned' | 'leave' | 'sick' | 'off' | 'other';

export function cellState(day: Day, today: string): CellState {
	if (day.absence === 'LEAVE') return 'leave';
	if (day.absence === 'SICK') return 'sick';
	if (day.absence) return 'other';
	if (day.date === today && day.workedMinutes === null) return 'today';
	if (day.date > today) return day.plannedMinutes ? 'planned' : 'off';
	if (day.workedMinutes !== null) return 'done';
	return day.plannedMinutes ? 'todo' : 'off';
}

export class CellError extends Error {}

/**
 * What typing a value in a cell changes: hours, or C, M, F or A for an absence. A day to come changes
 * the plan, which only the director decides; a day that has arrived records what was done.
 */
export function enterCell(
	day: Day,
	value: string,
	{ today, director }: { today: string; director: boolean }
): Day {
	const text = value.trim();
	const absence = absenceLetters[text.toUpperCase() as keyof typeof absenceLetters] ?? '';
	const minutes = absence ? null : parseDuration(text);
	const french = day.date.split('-').reverse().join('/');
	if (minutes === undefined) {
		throw new CellError(`Le ${french} : des heures (7, 7h30) ou la lettre C, M, F ou A.`);
	}
	if (day.date > today) {
		if (absence) return { ...day, absence };
		if (minutes !== null && !director) {
			throw new CellError(`Le ${french} est à venir : seule la direction change le prévu.`);
		}
		// Emptying an absence gives the day its plan back
		if (minutes === null && (day.absence || !director)) return { ...day, absence: '' };
		return { ...day, absence: '', plannedMinutes: minutes ?? 0 };
	}
	return { ...day, absence, workedMinutes: minutes };
}

/**
 * Where the year will end: what was done, then what is planned for the rest, and how far that is from
 * the yearly hours once declared overtime is set apart. Above zero there are too many hours.
 */
export function landing(
	days: Day[],
	contracts: Contract[],
	annual: number,
	overtimeMinutes: number
) {
	const minutes = sum(days, expectedOf);
	return { minutes, gap: minutes + sickShift(days, contracts) - annual - overtimeMinutes };
}

/**
 * A cell is sent with what it showed, so that only what the person changed is written. The list of
 * absences and the field say the same thing: the field wins when it was touched.
 */
export function pickCell(shown: string, typed: string, chosen: string | null) {
	if (typed.trim().toUpperCase() !== shown.toUpperCase()) return typed.trim();
	const before = absenceLetter(absenceOf(shown));
	return chosen !== null && chosen !== before ? chosen : undefined;
}

export const absenceOf = (value: string) =>
	absenceLetters[value.trim().toUpperCase() as keyof typeof absenceLetters] ?? '';

/** The days of a month by week, Monday first, with holes where the month does not reach */
export function monthWeeks(month: string) {
	const first = `${month}-01`;
	const weeks: (string | null)[][] = [];
	for (let start = weekStart(first); start.slice(0, 7) <= month; start = addDays(start, 7)) {
		weeks.push(
			Array.from({ length: 7 }, (_, index) => addDays(start, index)).map((date) =>
				date.startsWith(month) ? date : null
			)
		);
	}
	return weeks;
}
