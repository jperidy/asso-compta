import { addDays, formatDate } from './dates';
import { weekStart } from './worktime';

/**
 * How often an action comes back: a number of days or of months, never both. The words are those of
 * calendars (RFC 5545): an interval, days of the week, a rank in the month, a last day
 */
export interface Repetition {
	repeatDays: number;
	repeatMonths: number;
	/** ISO days, 1 for Monday: '24' for Tuesday and Thursday; empty for the day of the due date */
	repeatWeekdays: string;
	/** Which one of these days in the month, -1 for the last; 0 without */
	repeatRank: number;
	/** Included; empty when it never ends */
	repeatUntil: string;
}

const never: Repetition = {
	repeatDays: 0,
	repeatMonths: 0,
	repeatWeekdays: '',
	repeatRank: 0,
	repeatUntil: ''
};

export const repetitions = {
	non: { ...never, label: 'Ne se répète pas' },
	jour: { ...never, label: 'Tous les jours', repeatDays: 1 },
	semaine: { ...never, label: 'Toutes les semaines', repeatDays: 7 },
	mois: { ...never, label: 'Tous les mois', repeatMonths: 1 },
	trimestre: { ...never, label: 'Tous les 3 mois', repeatMonths: 3 },
	semestre: { ...never, label: 'Tous les 6 mois', repeatMonths: 6 },
	an: { ...never, label: 'Tous les ans', repeatMonths: 12 }
} as const satisfies Record<string, Repetition & { label: string }>;

export type RepetitionKey = keyof typeof repetitions | 'autre';

const presets = Object.keys(repetitions) as (keyof typeof repetitions)[];

export const repetitionKeys: [RepetitionKey, ...RepetitionKey[]] = ['autre', ...presets];

export const repetitionLabels: [RepetitionKey, string][] = [
	...presets.map((key): [RepetitionKey, string] => [key, repetitions[key].label]),
	['autre', 'Autre rythme…']
];

export const repetitionUnits = {
	jour: 'jours',
	semaine: 'semaines',
	mois: 'mois',
	an: 'ans'
} as const;

export type RepetitionUnit = keyof typeof repetitionUnits;

export const weekdayNames = [
	'lundi',
	'mardi',
	'mercredi',
	'jeudi',
	'vendredi',
	'samedi',
	'dimanche'
] as const;

export const ranks: [string, string][] = [
	['0', 'Le même jour du mois que l’échéance'],
	['1', 'Le premier'],
	['2', 'Le deuxième'],
	['3', 'Le troisième'],
	['4', 'Le quatrième'],
	['-1', 'Le dernier']
];

const everyDay = '1234567';
const workingDays = '12345';

export const rankedDays: [string, string][] = [
	...weekdayNames.map((name, index): [string, string] => [String(index + 1), name]),
	[workingDays, 'jour ouvré (du lundi au vendredi)'],
	[everyDay, 'jour du mois']
];

/** What the form asks */
export interface RepetitionChoice {
	key: RepetitionKey;
	every: number;
	unit: RepetitionUnit;
	weekdays: string[];
	rank: number;
	rankDay: string;
	until: string;
}

const isWeekly = (rule: Repetition) => rule.repeatDays > 0 && rule.repeatDays % 7 === 0;

export const repeats = (rule: Repetition) => rule.repeatDays > 0 || rule.repeatMonths > 0;

/** Its days are chosen by name, and not taken from the due date */
export const hasOwnDays = (rule: Repetition) => rule.repeatRank !== 0 || rule.repeatWeekdays !== '';

/** The rule behind the answers; those which do not concern the rhythm chosen are ignored */
export function ruleOf(choice: RepetitionChoice): Repetition {
	const { key, every, unit, rank, rankDay, until } = choice;
	const rhythm =
		key !== 'autre'
			? repetitions[key]
			: {
					repeatDays: unit === 'jour' ? every : unit === 'semaine' ? 7 * every : 0,
					repeatMonths: unit === 'mois' ? every : unit === 'an' ? 12 * every : 0
				};
	const { repeatDays, repeatMonths } = rhythm;
	const rule = { ...never, repeatDays, repeatMonths };
	if (!repeats(rule)) return never;
	const weekly = isWeekly(rule) && (key !== 'autre' || unit === 'semaine');
	const ranked = repeatMonths > 0 && rank !== 0;
	return {
		...rule,
		repeatWeekdays: weekly
			? [...everyDay].filter((day) => choice.weekdays.includes(day)).join('')
			: ranked
				? rankDay
				: '',
		repeatRank: ranked ? rank : 0,
		repeatUntil: until
	};
}

/** The answers that give this rule, to show it in the form again */
export function choiceOf(rule: Repetition): RepetitionChoice {
	const { repeatDays, repeatMonths, repeatWeekdays, repeatRank } = rule;
	const weekly = isWeekly(rule);
	const [every, unit]: [number, RepetitionUnit] = weekly
		? [repeatDays / 7, 'semaine']
		: repeatDays
			? [repeatDays, 'jour']
			: repeatMonths && repeatMonths % 12 === 0
				? [repeatMonths / 12, 'an']
				: repeatMonths
					? [repeatMonths, 'mois']
					: [2, 'semaine'];
	return {
		key:
			presets.find(
				(key) =>
					repetitions[key].repeatDays === repeatDays &&
					repetitions[key].repeatMonths === repeatMonths
			) ?? 'autre',
		every,
		unit,
		weekdays: weekly ? [...repeatWeekdays] : [],
		rank: repeatRank,
		rankDay: (repeatRank && repeatWeekdays) || '1',
		until: rule.repeatUntil
	};
}

/** The same day some months later, or the last day of a shorter month */
export function addMonths(date: string, months: number, day = Number(date.slice(8))) {
	const [year, month] = date.split('-').map(Number) as [number, number];
	const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
	return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
		.toISOString()
		.slice(0, 10);
}

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

/** The first, the second… or the last of these weekdays in the month of that date */
function rankedDay({ repeatWeekdays, repeatRank }: Repetition, date: string) {
	const month = date.slice(0, 7);
	const days = Array.from({ length: 31 }, (_, index) => addDays(`${month}-01`, index)).filter(
		(day) => day.startsWith(month) && repeatWeekdays.includes(String(weekdayOf(day)))
	);
	return days.at(repeatRank > 0 ? repeatRank - 1 : repeatRank)!;
}

/** The date it comes back on for the nth time after that one; `day` is the day of the month kept */
export function turnAfter(rule: Repetition, from: string, count: number, day?: number) {
	const { repeatDays, repeatMonths, repeatWeekdays, repeatRank } = rule;
	if (repeatRank) {
		const already = rankedDay(rule, from) > from ? 1 : 0;
		return rankedDay(rule, addMonths(`${from.slice(0, 7)}-01`, repeatMonths * (count - already)));
	}
	if (!repeatDays) return addMonths(from, repeatMonths * count, day);
	if (!repeatWeekdays) return addDays(from, repeatDays * count);
	const days = [...repeatWeekdays].map(Number);
	const sameWeek = days.filter((one) => one > weekdayOf(from));
	const rest = count - sameWeek.length - 1;
	const shift =
		rest < 0
			? sameWeek[count - 1]!
			: days[rest % days.length]! + repeatDays * (Math.floor(rest / days.length) + 1);
	return addDays(weekStart(from), shift - 1);
}

const daysFrom = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Whether that date is one of the days of the rhythm counted from `from`; the day of the month is not looked at */
export function isTurn(rule: Repetition, from: string, date: string) {
	const { repeatDays, repeatWeekdays, repeatRank } = rule;
	if (repeatRank) return rankedDay(rule, date) === date;
	if (!repeatWeekdays) return repeatDays > 0 && daysFrom(from, date) % repeatDays === 0;
	return (
		repeatWeekdays.includes(String(weekdayOf(date))) &&
		daysFrom(weekStart(from), weekStart(date)) % repeatDays === 0
	);
}

/** The first due date of an action whose days are chosen by name, from today on */
export function firstTurn(rule: Repetition, today: string) {
	if (isTurn(rule, today, today)) return today;
	const closest = rule.repeatRank ? { ...rule, repeatMonths: 1 } : { ...rule, repeatDays: 7 };
	return turnAfter(closest, today, 1);
}

/** The first due dates, to check a rhythm before saving it */
export function previewTurns(rule: Repetition, dueDate: string, today: string, length = 4) {
	if (!repeats(rule)) return [];
	const first = dueDate || (hasOwnDays(rule) ? firstTurn(rule, today) : '');
	if (!first) return [];
	return Array.from({ length }, (_, index) =>
		index ? turnAfter(rule, first, index) : first
	).filter((date, index) => !index || !rule.repeatUntil || date <= rule.repeatUntil);
}

const listed = (names: string[]) =>
	names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names.at(-1)}` : (names[0] ?? '');

/** Tous les mardis et jeudis ; Tous les 3 mois, le dernier mardi, jusqu’au 30/06/2027 */
export function repetitionText(rule: Repetition) {
	const { repeatDays, repeatMonths, repeatWeekdays, repeatRank, repeatUntil } = rule;
	if (!repeats(rule)) return '';
	const names = [...repeatWeekdays].map((day) => weekdayNames[Number(day) - 1]!);
	const weeks = isWeekly(rule) ? repeatDays / 7 : 0;
	const years = repeatMonths % 12 === 0 ? repeatMonths / 12 : 0;
	const many = (count: number, unit: string) => `Tous les ${count > 1 ? `${count} ` : ''}${unit}`;
	const working = repeatWeekdays === workingDays;
	const rhythm = () => {
		if (weeks === 1 && !repeatRank && names.length) {
			return working
				? 'Du lundi au vendredi'
				: `Tous les ${listed(names.map((name) => `${name}s`))}`;
		}
		if (weeks) {
			const base = weeks > 1 ? `Toutes les ${weeks} semaines` : 'Toutes les semaines';
			if (!names.length) return base;
			return `${base}, ${working ? 'du lundi au vendredi' : listed(names.map((name) => `le ${name}`))}`;
		}
		if (repeatDays) return many(repeatDays, 'jours');
		const base = years ? many(years, 'ans') : many(repeatMonths, 'mois');
		if (!repeatRank) return base;
		const rank = ranks.find(([value]) => value === String(repeatRank))![1].toLowerCase();
		const day =
			repeatWeekdays === everyDay ? 'jour du mois' : working ? 'jour ouvré' : listed(names);
		return `${base}, ${rank} ${day}`;
	};
	return `${rhythm()}${repeatUntil ? `, jusqu’au ${formatDate(repeatUntil)}` : ''}`;
}
