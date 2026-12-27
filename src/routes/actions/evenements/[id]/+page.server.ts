import { byDue } from '#lib/domain/actions';
import { mayClose, actionsOf, healthOf } from '#lib/server/services/team-events';
import { leadsEvent, personView, viewAction, viewActions } from '#lib/server/services/team-board';
import { eventPage } from '#lib/server/team-pages';
import { isEventOpen } from '#lib/domain/team-events';

export const load = async ({ locals, params }) => {
	const { board, event } = await eventPage(locals.user, params.id);
	const { viewer } = board;
	const health = healthOf(board, event);
	const actions = actionsOf(board, event.id);
	const before = actions.filter((action) => health.before.includes(action.id)).sort(byDue);
	const open = isEventOpen(event);
	return {
		today: board.today,
		event: {
			id: event.id,
			name: event.name,
			startDate: event.startDate,
			endDate: event.endDate,
			closedOn: event.closedOn,
			keepNote: event.keepNote,
			changeNote: event.changeNote,
			cancelReason: event.cancelReason
		},
		responsible: personView(board, event.responsibleId),
		state: health.state,
		concerns: health.concerns,
		done: health.done,
		before: before
			.filter((action) => !before.some((other) => other.id === action.parentId))
			.flatMap((action) => [action, ...before.filter((one) => one.parentId === action.id)])
			.map((action) => viewAction(board, action)),
		after: viewActions(
			board,
			actions.filter((action) => health.after.includes(action.id))
		),
		dropped: viewActions(
			board,
			actions.filter((action) => health.dropped.includes(action.id))
		),
		mayManage: viewer.director && open,
		mayAdd: open && (viewer.director || leadsEvent(board, event.id)),
		mayClose: mayClose(board, event),
		mayRepeat: viewer.director && event.closedOn !== ''
	};
};
