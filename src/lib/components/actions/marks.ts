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
