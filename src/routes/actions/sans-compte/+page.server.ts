import { isOpen } from '#lib/domain/actions';
import { addDays } from '#lib/domain/dates';
import { isRelay, viewActions } from '#lib/server/services/team-board';
import { board as boardFor } from '#lib/server/team-pages';

/** Asked about two weeks ahead: before that, nobody has started */
const askDays = 14;

export const load = async ({ locals }) => {
	const board = await boardFor(locals.user);
	const relayed = viewActions(
		board,
		[...board.actions.values()].filter((action) => isOpen(action) && isRelay(board, action))
	);
	const soon = addDays(board.today, askDays);
	const now = relayed.filter(
		(action) => action.dueDate <= soon || action.risk || action.status !== 'TODO'
	);
	return { today: board.today, actions: now, laterCount: relayed.length - now.length };
};
