import { error } from '@sveltejs/kit';
import { isOpen } from '#lib/domain/actions';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { actionsOf, closeEvent, mayClose } from '#lib/server/services/team-events';
import { eventPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, event } = await eventPage(locals.user, params.id);
	if (!mayClose(board, event))
		error(403, 'Cet événement ne peut pas être clos par vous, ou pas encore.');
	return {
		id: event.id,
		name: event.name,
		open: actionsOf(board, event.id).filter(isOpen).length
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		await closeEvent(reader(locals.user), id, parse({ keepNote: text, changeNote: text }, data));
		redirectWith(cookies, `/actions/evenements/${id}`, 'Événement clos.');
	})
};
