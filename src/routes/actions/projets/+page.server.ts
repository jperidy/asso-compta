import { isEventOpen } from '#lib/domain/team-events';
import { actionsOf, healthOf } from '#lib/server/services/team-events';
import { viewAction } from '#lib/server/services/team-board';
import { board as boardFor } from '#lib/server/team-pages';

export const load = async ({ locals }) => {
	const board = await boardFor(locals.user);
	const views = [...board.events.values()].map((event) => {
		const { state, concerns, done, before } = healthOf(board, event);
		return {
			id: event.id,
			name: event.name,
			startDate: event.startDate,
			endDate: event.endDate,
			open: isEventOpen(event),
			state,
			concerns: concerns.map((concern) => concern.text),
			done,
			total: before.length,
			actions: actionsOf(board, event.id)
				.filter((action) => before.includes(action.id))
				.map((action) => viewAction(board, action))
		};
	});
	return {
		today: board.today,
		director: board.viewer.director,
		coming: views.filter((event) => event.open),
		past: views.filter((event) => !event.open).reverse()
	};
};
