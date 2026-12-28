import { isOpen, plural } from '#lib/domain/actions';
import { repeats } from '#lib/domain/repetition';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { actionsOf, cancelEvent, splitOnCancel } from '#lib/server/services/team-events';
import { eventPage, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, event } = await eventPage(locals.user, params.id, 'director');
	const { kept, dropped } = splitOnCancel(actionsOf(board, event.id).filter(isOpen));
	return {
		id: event.id,
		name: event.name,
		kept: kept.map((one) => one.title),
		dropped: dropped.map((one) => one.title),
		repeated: dropped.some(repeats)
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { reason } = parse({ reason: required }, data);
		const { dropped } = await cancelEvent(reader(locals.user), id, reason);
		redirectWith(
			cookies,
			`/actions/evenements/${id}`,
			dropped ? `Événement annulé, avec ${plural(dropped, 'action')}.` : 'Événement annulé.'
		);
	})
};
