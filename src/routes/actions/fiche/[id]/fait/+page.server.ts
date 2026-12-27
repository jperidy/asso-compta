import { formatEffort, isOpen, nextDue } from '#lib/domain/actions';
import { fullDay } from '#lib/domain/day-names';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, date, parse, text } from '#lib/server/forms';
import { finishAction } from '#lib/server/services/actions';
import { childrenOf, viewAction } from '#lib/server/services/team-board';
import { actionPage, effort, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, action } = await actionPage(locals.user, params.id, 'edit');
	return {
		today: board.today,
		action: viewAction(board, action),
		estimate: formatEffort(action.estimatedMinutes),
		remaining: childrenOf(board, action.id)
			.filter(isOpen)
			.map((child) => viewAction(board, child)),
		next: action.repeatMonths && !action.repeated ? nextDue(action, board.today) : ''
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { doneDate, comment } = parse({ doneDate: date, comment: text }, data);
		const spentMinutes = effort(data, 'spent', 'Temps passé');
		const { nextDate } = await finishAction(reader(locals.user), id, {
			doneDate,
			comment,
			spentMinutes
		});
		redirectWith(
			cookies,
			cameFrom(data, `/actions/fiche/${id}`),
			nextDate ? `Action faite. La suivante est prévue le ${fullDay(nextDate)}.` : 'Action faite.'
		);
	})
};
