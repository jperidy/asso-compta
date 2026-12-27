import { actionNatures } from '#lib/domain/actions';
import type { ActionView } from '#lib/server/services/team-board';

/** How an action stands in the picture of an event */
export const markNames = {
	done: 'Faites',
	doneLate: 'Faites en retard',
	open: 'À faire',
	watch: 'À surveiller',
	late: 'En retard'
} as const;

export type Mark = keyof typeof markNames;

export const markColours: Record<Mark, string> = {
	done: 'bg-emerald-600',
	doneLate: 'bg-emerald-300',
	open: 'bg-slate-400',
	watch: 'bg-amber-500',
	late: 'bg-red-600'
};

export const mark = (action: ActionView): Mark =>
	action.status === 'DONE'
		? action.doneLate
			? 'doneLate'
			: 'done'
		: action.late
			? 'late'
			: action.risk || action.status === 'WAIT' || !action.responsible || !action.dueDate
				? 'watch'
				: 'open';

/** What something is on a calendar: a sign as well as a colour */
export const kindMarks = {
	EVENT: { name: 'Événement', sign: '★', colour: 'bg-primary text-white' },
	MAINTENANCE: { name: actionNatures.MAINTENANCE, sign: '■', colour: 'bg-sky-100 text-sky-950' },
	ORGANISATION: {
		name: actionNatures.ORGANISATION,
		sign: '●',
		colour: 'bg-amber-100 text-amber-950'
	},
	COMMUNICATION: {
		name: actionNatures.COMMUNICATION,
		sign: '▲',
		colour: 'bg-pink-100 text-pink-950'
	}
} as const;
