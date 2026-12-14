import type { CellState } from '#lib/domain/worktime';

export interface CellView {
	/** Employee and date: the name of the fields */
	key: string;
	date: string;
	/** What the cell showed when the page was loaded */
	shown: string;
	/** What it holds now, typed or not */
	value: string;
	state: CellState;
	dirty: boolean;
	invalid: boolean;
	editable: boolean;
	holiday: string;
	/** Who entered it and when, empty while nobody did */
	trace: string;
}

export const stateNames: Record<CellState, string> = {
	done: 'réalisé',
	todo: 'à saisir',
	today: 'aujourd’hui',
	planned: 'prévisionnel',
	leave: 'congé',
	sick: 'maladie',
	other: 'absence',
	off: 'repos'
};

export const stateStyles: Record<CellState, string> = {
	done: 'border-primary bg-primary text-white',
	todo: 'border-2 border-dashed border-amber-800 bg-amber-100 text-ink',
	today: 'border-ink bg-white text-ink',
	planned: 'border-indigo-400 bg-white text-primary-dark',
	leave: 'border-teal-700 bg-teal-100 text-teal-900',
	sick: 'border-pink-800 bg-pink-100 text-pink-900',
	other: 'border-slate-600 bg-slate-200 text-ink',
	off: 'border-line bg-white text-muted'
};

export function cellStyle(cell: CellView) {
	if (cell.invalid) return 'border-2 border-red-700 bg-red-50 text-red-900';
	if (cell.dirty) return 'border-2 border-ink bg-white text-ink';
	if (cell.state === 'off' && cell.holiday) return 'border-slate-200 bg-slate-200 text-muted';
	return stateStyles[cell.state];
}
