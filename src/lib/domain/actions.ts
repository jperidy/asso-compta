import { addDays } from './dates';
import { shortDay } from './day-names';
import { weekStart } from './worktime';

/** Durations are integers, in minutes; an absent date is an empty string */
export const actionStatuses = {
	TODO: 'À faire',
	DOING: 'En cours',
	WAIT: 'En attente',
	DONE: 'Faite',
	CANCELLED: 'Annulée'
} as const;

export const actionNatures = {
	MAINTENANCE: 'Maintenance',
	ORGANISATION: 'Organisation',
	COMMUNICATION: 'Communication'
} as const;

/** How often an action comes back: a number of days or of months, never both */
export interface Repetition {
	repeatDays: number;
	repeatMonths: number;
}

export const repetitions = {
	non: { label: 'Ne se répète pas', repeatDays: 0, repeatMonths: 0 },
	jour: { label: 'Tous les jours', repeatDays: 1, repeatMonths: 0 },
	semaine: { label: 'Toutes les semaines', repeatDays: 7, repeatMonths: 0 },
	mois: { label: 'Tous les mois', repeatDays: 0, repeatMonths: 1 },
	trimestre: { label: 'Tous les 3 mois', repeatDays: 0, repeatMonths: 3 },
	semestre: { label: 'Tous les 6 mois', repeatDays: 0, repeatMonths: 6 },
	an: { label: 'Tous les ans', repeatDays: 0, repeatMonths: 12 }
} as const satisfies Record<string, Repetition & { label: string }>;

export type RepetitionKey = keyof typeof repetitions;

export const repetitionKeys = Object.keys(repetitions) as [RepetitionKey, ...RepetitionKey[]];

export const repetitionOf = (action: Repetition): RepetitionKey | undefined =>
	repetitionKeys.find(
		(key) =>
			repetitions[key].repeatDays === action.repeatDays &&
			repetitions[key].repeatMonths === action.repeatMonths
	);

export const repeats = (action: Repetition) => action.repeatDays > 0 || action.repeatMonths > 0;

export type ActionStatus = keyof typeof actionStatuses;
export type ActionNature = keyof typeof actionNatures;

export interface Slot {
	date: string;
	minutes: number;
}

export interface ActionFacts {
	id: number;
	title: string;
	nature: ActionNature;
	status: ActionStatus;
	responsibleId: number | null;
	dueDate: string;
	firstDueDate: string;
	dueMoves: number;
	dueFollows: boolean;
	estimatedMinutes: number;
	firstEstimatedMinutes: number;
	/** Put off although started: late whatever its new date */
	lateSince: string;
	waitReason: string;
	remindDate: string;
	doneDate: string;
	repeatDays: number;
	repeatMonths: number;
	/** Its date before being put off once: the next ones keep that rhythm */
	rhythmDate: string;
	/** 0: the day of its due date */
	repeatDay: number;
	eventId: number | null;
	required: boolean;
	waived: boolean;
	afterEvent: boolean;
	parentId: number | null;
	afterId: number | null;
	slots: Slot[];
}

/** What the rules need to know beyond the action itself */
export interface Around {
	today: string;
	byId: Map<number, ActionFacts>;
	/** Whether the person is on leave or absent that day */
	isAway: (memberId: number, date: string) => boolean;
	/** Hours planned that day; null without a contract, or when nothing is known */
	hoursOn?: (memberId: number, date: string) => number | null;
	/** What is free from today to that day, everything placed and reserved taken off */
	freeUntil?: (memberId: number, date: string) => number | null;
	/** Leave and planned work are nobody else's business: the reader is only told to ask */
	isPrivate?: (action: ActionFacts) => boolean;
}

const askThem = 'à vérifier avec son responsable';

/** An action close to its due date is watched from this many days before */
export const riskDays = 14;
const startDays = 7;

export const plural = (count: number, one: string, many = `${one}s`) =>
	`${count} ${count > 1 ? many : one}`;

export const daysBetween = (from: string, to: string) =>
	Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** The same day some months later, or the last day of a shorter month */
export function addMonths(date: string, months: number, day = Number(date.slice(8))) {
	const [year, month] = date.split('-').map(Number) as [number, number];
	const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
	return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last)))
		.toISOString()
		.slice(0, 10);
}

/** 45 min, 2 h, 2h30, 1,5 (hours); null when it cannot be read, or is above 1 000 hours */
export function parseEffort(value: string): number | null {
	const text = value.trim().toLowerCase().replace(/\s/g, '').replace(',', '.');
	const clock = /^(\d{1,4})h(\d{1,2})?(?:min|mn)?$/.exec(text);
	const short = /^(\d{1,4})(?:min|mn|m)$/.exec(text);
	const decimal = /^\d{1,4}(\.\d+)?h?$/.exec(text);
	if (clock && Number(clock[2] ?? 0) > 59) return null;
	const minutes = clock
		? Number(clock[1]) * 60 + Number(clock[2] ?? 0)
		: short
			? Number(short[1])
			: decimal
				? Math.round(parseFloat(text) * 60)
				: null;
	return minutes === null || minutes > 60_000 ? null : minutes;
}

export function formatEffort(minutes: number) {
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	if (!minutes) return '0 h';
	if (!hours) return `${rest} min`;
	return `${hours} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

export const isOpen = (action: Pick<ActionFacts, 'status'>) =>
	action.status !== 'DONE' && action.status !== 'CANCELLED';

const isOverdue = ({ dueDate }: Pick<ActionFacts, 'dueDate'>, today: string) =>
	dueDate !== '' && dueDate < today;

export const isLate = (
	action: Pick<ActionFacts, 'status' | 'dueDate' | 'lateSince'>,
	today: string
) => isOpen(action) && (action.lateSince !== '' || isOverdue(action, today));

/**
 * Why it is late: days past its date, or put off after having been started. The new day and the time
 * left are only told to those who see the work of the person
 */
export function latenessText(
	action: Pick<ActionFacts, 'status' | 'dueDate' | 'lateSince' | 'estimatedMinutes' | 'slots'>,
	today: string,
	detailed = false
) {
	const { dueDate, lateSince, slots } = action;
	const overdue = isOverdue(action, today);
	const since = lateSince && (!overdue || lateSince < dueDate) ? lateSince : dueDate;
	const days = since < today ? `${plural(daysBetween(since, today), 'jour')} de retard` : '';
	if (!lateSince) return days;
	const coming = slots.filter((slot) => slot.date >= today);
	const next = coming.map((slot) => slot.date).sort()[0];
	const left = coming.reduce((sum, slot) => sum + slot.minutes, minutesLeft(action));
	return [
		days,
		detailed && next && next !== lateSince
			? `commencée puis reportée du ${shortDay(lateSince)} au ${shortDay(next)}`
			: `commencée puis reportée, prévue au départ le ${shortDay(lateSince)}`,
		detailed && left > 0 && `reste ${formatEffort(left)}`,
		dueDate && !overdue && `échéance le ${shortDay(dueDate)}`
	]
		.filter(Boolean)
		.join(', ');
}

export const wasDoneLate = (
	action: Pick<ActionFacts, 'status' | 'dueDate' | 'doneDate' | 'lateSince'>
) =>
	action.status === 'DONE' &&
	(action.lateSince !== '' || (action.dueDate !== '' && action.doneDate > action.dueDate));

/** What it takes each time, whatever the time left on this one */
export const usualMinutes = (
	action: Pick<ActionFacts, 'estimatedMinutes' | 'firstEstimatedMinutes'>
) => action.firstEstimatedMinutes || action.estimatedMinutes;

/** What still has to find a place in the days of the responsible */
export const minutesLeft = (action: Pick<ActionFacts, 'status' | 'estimatedMinutes' | 'slots'>) =>
	isOpen(action)
		? Math.max(
				0,
				action.estimatedMinutes - action.slots.reduce((sum, slot) => sum + slot.minutes, 0)
			)
		: 0;

/** The unfinished action this one waits for */
export function blockerOf(action: Pick<ActionFacts, 'afterId'>, byId: Around['byId']) {
	const before = action.afterId ? byId.get(action.afterId) : undefined;
	return before && isOpen(before) ? before : null;
}

/** Work placed on a day when the person is away, or no longer has hours */
export const isMisplaced = (
	{ responsibleId }: Pick<ActionFacts, 'responsibleId'>,
	date: string,
	{ today, isAway, hoursOn }: Around
) =>
	responsibleId !== null &&
	date >= today &&
	(isAway(responsibleId, date) || hoursOn?.(responsibleId, date) === 0);

/** Why an action which is not late yet may become so; empty when nothing says it will */
export function riskOf(action: ActionFacts, around: Around): string {
	const { today, byId, isAway } = around;
	const { dueDate, slots } = action;
	const own = (reason: string) => (around.isPrivate?.(action) ? askThem : reason);
	if (!isOpen(action) || isLate(action, today)) return '';
	const misplaced = slots.some((slot) => isMisplaced(action, slot.date, around));
	// Without a close due date, only an absence would explain that a colleague is told to ask
	const guessable = !dueDate || dueDate > addDays(today, riskDays);
	if (misplaced && !(guessable && around.isPrivate?.(action)))
		return own('du travail est placé un jour sans heures ou d’absence, à replacer');
	if (!dueDate) return '';
	if (dueDate > addDays(today, riskDays)) return '';
	if (action.status === 'WAIT') return waitText(action, today);
	if (!action.responsibleId) return 'sans responsable';
	const blocker = blockerOf(action, byId);
	if (blocker && (isLate(blocker, today) || !blocker.dueDate || blocker.dueDate > dueDate)) {
		return `attend « ${blocker.title} »`;
	}
	if (isAway(action.responsibleId, dueDate)) return own('échéance pendant une absence');
	if (slots.some((slot) => slot.date > dueDate)) {
		return own('du travail est placé après l’échéance');
	}
	const coming = slots.some((slot) => slot.date >= today);
	if (slots.length && !coming) {
		return own('le travail prévu est passé, où en est-on ?');
	}
	const left = minutesLeft(action);
	const free = around.freeUntil?.(action.responsibleId, dueDate) ?? null;
	if (left && free !== null && left > free) {
		return own(
			`reste ${formatEffort(left)} à placer, ${formatEffort(free)} libres d’ici l’échéance`
		);
	}
	const days = daysBetween(today, dueDate);
	if (action.status === 'TODO' && days <= startDays && !coming) {
		return `pas commencée, ${days ? `à ${plural(days, 'jour')} de l’échéance` : 'échéance aujourd’hui'}`;
	}
	return '';
}

export function waitText(
	{ waitReason, remindDate }: Pick<ActionFacts, 'waitReason' | 'remindDate'>,
	today: string
) {
	const reminder = !remindDate
		? ''
		: remindDate <= today
			? ', relance à faire'
			: `, relance le ${shortDay(remindDate)}`;
	return `en attente : ${waitReason}${reminder}`;
}

/** To be dealt with today by the person in charge */
export function isPressing(action: ActionFacts, today: string) {
	if (!isOpen(action)) return false;
	return (
		isLate(action, today) ||
		action.dueDate === today ||
		action.slots.some((slot) => slot.date === today) ||
		(action.status === 'WAIT' && action.remindDate !== '' && action.remindDate <= today) ||
		(action.slots.length > 0 && action.slots.every((slot) => slot.date < today))
	);
}

/** The due date and its history once moved to another day */
export function movedDue(
	action: Pick<ActionFacts, 'dueDate' | 'firstDueDate' | 'dueMoves'>,
	dueDate: string
) {
	if (action.dueDate === dueDate) return {};
	// The day of the month it is repeated on is the one of the new date
	const rhythm = { repeatDay: 0, rhythmDate: '' };
	if (!action.dueDate || !dueDate) return { dueDate, dueFollows: false, ...rhythm };
	return {
		dueDate,
		...rhythm,
		dueFollows: false,
		firstDueDate: action.firstDueDate || action.dueDate,
		dueMoves: action.dueMoves + 1
	};
}

/** How many days off in a row a daily action waits for the return of someone */
export const longestRest = 62;

type Rhythm = Pick<ActionFacts, 'dueDate' | 'doneDate' | 'repeatDay' | 'rhythmDate'> & Repetition;

const rhythmOf = (action: Rhythm, today: string) =>
	action.rhythmDate || action.dueDate || action.doneDate || today;

const occurrence = (action: Rhythm, today: string, count: number) => {
	const date = rhythmOf(action, today);
	return action.repeatDays
		? addDays(date, action.repeatDays * count)
		: addMonths(date, action.repeatMonths * count, repeatDayOf(action, date));
};

/** The first day someone works from that one; the day itself when they are not back for long */
export function firstWorked(date: string, works: (date: string) => boolean) {
	for (let rest = 0; rest < longestRest; rest++) {
		if (works(addDays(date, rest))) return addDays(date, rest);
	}
	return date;
}

/**
 * The due date of the next one, counted from the planned date and not from the day it was done. Those
 * missed are not caught up. Every day means every day with hours, for someone who has a planning
 */
export function nextDue(
	action: Rhythm,
	today: string,
	works: (date: string) => boolean = () => true
) {
	let count = 1;
	const isOver = (date: string) =>
		date < today || (action.rhythmDate !== '' && date <= action.dueDate);
	while (isOver(occurrence(action, today, count))) count++;
	const first = occurrence(action, today, count);
	return action.repeatDays === 1 ? firstWorked(first, works) : first;
}

/** The turns nobody did between this one and the next */
export function missedDates(
	action: Rhythm,
	next: string,
	today: string,
	works: (date: string) => boolean
) {
	const dates: string[] = [];
	for (let count = 1; occurrence(action, today, count) < next; count++) {
		const date = occurrence(action, today, count);
		if (date > action.dueDate && date < today && (action.repeatDays !== 1 || works(date))) {
			dates.push(date);
		}
	}
	return dates;
}

/** The dates among these a daily or weekly action will come back on: the next ones do not exist yet */
export function comingDates(action: ActionFacts, dates: string[], today: string) {
	const { dueDate, repeatDays } = action;
	if (!isOpen(action) || !repeatDays || !dueDate) return [];
	const from = rhythmOf(action, today);
	return dates.filter(
		(date) => date > dueDate && date > today && daysBetween(from, date) % repeatDays === 0
	);
}

const weekDays = 7;

/**
 * The days of the next one of a daily or weekly action: those of this one a week later. On a day
 * without hours, the work goes to the last day with some before it
 */
export function nextSlots(
	action: ActionFacts,
	due: string,
	today: string,
	works: (date: string) => boolean
): Slot[] {
	const asPlanned =
		action.repeatDays === weekDays &&
		action.slots.length > 0 &&
		action.dueDate !== '' &&
		!action.lateSince &&
		!action.rhythmDate &&
		!action.firstEstimatedMinutes;
	const shift = asPlanned ? daysBetween(action.dueDate, due) : 0;
	const wanted = asPlanned
		? action.slots.map((slot) => ({ date: addDays(slot.date, shift), minutes: slot.minutes }))
		: [{ date: due, minutes: usualMinutes(action) }];
	const days = new Map<string, number>();
	for (const { date, minutes } of wanted) {
		for (let back = 0; back < action.repeatDays; back++) {
			const day = addDays(date, -back);
			if (day < today) break;
			if (!works(day)) continue;
			days.set(day, (days.get(day) ?? 0) + minutes);
			break;
		}
	}
	return [...days].map(([date, minutes]) => ({ date, minutes }));
}

/** The work a daily or weekly action will bring back on these consecutive days */
export function comingWork(
	action: ActionFacts,
	dates: string[],
	today: string,
	works: (date: string) => boolean
): Slot[] {
	if (!action.repeatDays || !dates.length) return [];
	// The work of a week can be placed some days before its due date
	const later = Array.from({ length: action.repeatDays === 1 ? 0 : 2 * weekDays }, (_, index) =>
		addDays(dates.at(-1)!, index + 1)
	);
	return comingDates(action, [...dates, ...later], today)
		.flatMap((due) => nextSlots(action, due, today, works))
		.filter((slot) => slot.date > today && dates.includes(slot.date));
}

/** The day of the month it is repeated on, which a shorter month must not change for the next ones */
export const repeatDayOf = ({ repeatDay }: Pick<ActionFacts, 'repeatDay'>, date: string) =>
	repeatDay || Number(date.slice(8));

export type Situation = 'open' | 'late' | 'risk' | 'week' | 'unassigned' | 'undated' | ActionStatus;

export const situations: Record<Situation, string> = {
	open: 'Non terminées',
	late: 'En retard',
	risk: 'Risque de retard',
	week: 'À finir cette semaine',
	unassigned: 'Sans responsable',
	undated: 'Sans date',
	...actionStatuses
};

export const isSituation = (value: string): value is Situation => Object.hasOwn(situations, value);

export function inSituation(action: ActionFacts, situation: Situation, around: Around) {
	const { today } = around;
	switch (situation) {
		case 'open':
			return isOpen(action);
		case 'late':
			return isLate(action, today);
		case 'risk':
			return riskOf(action, around) !== '';
		case 'week':
			return (
				isOpen(action) && action.dueDate >= today && action.dueDate <= addDays(weekStart(today), 6)
			);
		case 'unassigned':
			return isOpen(action) && !action.responsibleId;
		case 'undated':
			return isOpen(action) && !action.dueDate;
		default:
			return action.status === situation;
	}
}

export const periods = {
	'semaine-derniere': 'Semaine dernière',
	semaine: 'Cette semaine',
	'semaine-prochaine': 'Semaine prochaine',
	'mois-dernier': 'Mois dernier',
	mois: 'Ce mois',
	'mois-prochain': 'Mois prochain'
} as const;

export type Period = keyof typeof periods;

export function periodBounds(period: Period, today: string): { from: string; to: string } {
	const week = (shift: number) => {
		const from = addDays(weekStart(today), 7 * shift);
		return { from, to: addDays(from, 6) };
	};
	const month = (shift: number) => {
		const from = addMonths(`${today.slice(0, 7)}-01`, shift);
		return { from, to: addDays(addMonths(from, 1), -1) };
	};
	return {
		'semaine-derniere': () => week(-1),
		semaine: () => week(0),
		'semaine-prochaine': () => week(1),
		'mois-dernier': () => month(-1),
		mois: () => month(0),
		'mois-prochain': () => month(1)
	}[period]();
}

export const periodDates = {
	echeance: 'Échéance',
	realisation: 'Date de réalisation',
	travail: 'Travail placé'
} as const;

export type PeriodDate = keyof typeof periodDates;

/** Whether the action falls in the period; every action does when it has no bounds */
export function inPeriod(
	action: Pick<ActionFacts, 'dueDate' | 'doneDate' | 'slots'>,
	{ from, to, by }: { from: string; to: string; by: PeriodDate }
) {
	if (!from && !to) return true;
	const within = (date: string) => date !== '' && (!from || date >= from) && (!to || date <= to);
	if (by === 'travail') return action.slots.some((slot) => within(slot.date));
	return within(by === 'echeance' ? action.dueDate : action.doneDate);
}

/** Undated last, then the closest first */
export const byDue = (
	a: { dueDate: string; title: string },
	b: { dueDate: string; title: string }
) =>
	(a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title, 'fr');

export const initials = (name: string) =>
	name
		.split(/[\s-]+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((word) => word[0]!.toUpperCase())
		.join('');
