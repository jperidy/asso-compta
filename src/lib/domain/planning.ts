/** What someone has planned on a day; `null`: no contract, no limit */
export type PlannedMinutes = number | null;

export interface PlanDay {
	planned: PlannedMinutes;
	/** Minutes kept for courses or supervision */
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
	action: { dueDate: string; responsibleId: number | null },
	weekEnd: string
): Tray =>
	!action.dueDate
		? 'sans-date'
		: action.dueDate > weekEnd
			? 'plus-tard'
			: action.responsibleId
				? 'semaine'
				: 'donner';
