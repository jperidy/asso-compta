import type { ActionFacts, Slot } from './actions';

/** What someone has planned on a day; `null`: no contract, no limit */
export type PlannedMinutes = number | null;

export interface PlanDay {
	planned: PlannedMinutes;
	/** Minutes kept for courses, supervision, and the actions which come back that day */
	reserved: number;
	/** Minutes of actions placed that day */
	placed: number;
}

/** Hours planned that day, less what is reserved */
export const roomOf = ({ planned, reserved }: PlanDay): PlannedMinutes =>
	planned === null ? null : Math.max(0, planned - reserved);

/** Negative when too much is placed */
export function freeOf(day: PlanDay): PlannedMinutes {
	const room = roomOf(day);
	return room === null ? null : room - day.placed;
}

const total = (slots: Slot[]) => slots.reduce((sum, slot) => sum + slot.minutes, 0);

/** Takes off the last days what goes over */
function trimmed(slots: Slot[], minutes: number) {
	let room = minutes;
	return slots.flatMap((slot) => {
		const kept = Math.min(slot.minutes, room);
		room -= kept;
		return kept > 0 ? [{ date: slot.date, minutes: kept }] : [];
	});
}

/**
 * The days of a started action once the time left is known. What was planned on past days stays there;
 * the time left goes to the days to come, on the chosen one first. Without `from` only the end moves
 */
export function replan(
	slots: Slot[],
	{
		estimated,
		remaining,
		from,
		to,
		today
	}: { estimated: number; remaining: number; from: string; to: string; today: string }
) {
	const past = slots.filter((slot) => slot.date < today);
	const moving = slots.find((slot) => slot.date === from)?.minutes ?? 0;
	const coming = slots.filter((slot) => slot.date >= today && slot.date !== from);
	const doneToday =
		from === today ? Math.min(moving, Math.max(0, estimated - total(past) - remaining)) : 0;
	// What had no day yet still has none
	const unplaced = Math.max(0, estimated - total(slots));
	const moved = from
		? Math.max(Math.min(remaining, moving), remaining - total(coming) - unplaced)
		: 0;
	const days = new Map(
		[...past, ...trimmed(coming, remaining - moved)].map((slot) => [slot.date, slot.minutes])
	);
	if (doneToday) days.set(today, doneToday);
	if (moved) days.set(to, (days.get(to) ?? 0) + moved);
	return {
		slots: [...days].map(([date, minutes]) => ({ date, minutes })),
		moved,
		estimatedMinutes: total(past) + doneToday + remaining
	};
}

/**
 * Its days before it was put off are over, what was done today included; the last one is not when
 * nothing comes after
 */
export const isMovable = (
	{ lateSince, slots }: Pick<ActionFacts, 'lateSince' | 'slots'>,
	date: string,
	today: string
) => !lateSince || !slots.some((slot) => slot.date > date) || (date >= today && date !== lateSince);

/** Putting off work that may have begun: its day has come, or some was done already */
export const asksIfStarted = (
	action: Pick<ActionFacts, 'status' | 'slots'>,
	from: string,
	to: string,
	today: string
) =>
	from < today ||
	(to > from &&
		(from === today ||
			action.status === 'DOING' ||
			action.slots.some((slot) => slot.date < today)));

const leastMinutes = 60;

/** Dropped on a day, an action takes what is free there; an hour where nothing is */
export function minutesToPlace(rest: number, day: PlanDay) {
	const free = freeOf(day);
	return Math.min(rest, free === null ? rest : free > 0 ? free : leastMinutes);
}

export const trays = {
	donner: {
		label: 'À confier',
		about:
			'Pour cette semaine ou en retard, sans responsable. La personne chez qui on dépose l’action en devient responsable.'
	},
	semaine: { label: 'Confiées', about: 'Pour cette semaine ou en retard, avec un responsable.' },
	'sans-date': {
		label: 'Sans date',
		about: 'Le jour où on dépose l’action devient son échéance.'
	},
	'plus-tard': {
		label: 'Plus tard',
		about: 'Pour après cette semaine, avec ou sans responsable.'
	}
} as const;

export type Tray = keyof typeof trays;

export const isTray = (value: string): value is Tray => Object.hasOwn(trays, value);

/** Where an action waits, according to the last day of the week shown */
export const trayOf = (
	action: { dueDate: string; responsibleId: number | null; lateSince: string },
	weekEnd: string
): Tray =>
	!action.dueDate
		? 'sans-date'
		: action.dueDate > weekEnd && !action.lateSince
			? 'plus-tard'
			: action.responsibleId
				? 'semaine'
				: 'donner';
