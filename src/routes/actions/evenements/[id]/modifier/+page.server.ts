import { addDays } from '#lib/domain/dates';
import { error } from '@sveltejs/kit';
import { byDue, plural } from '#lib/domain/actions';
import { isEventOpen } from '#lib/domain/team-events';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse } from '#lib/server/forms';
import { choosable } from '#lib/server/services/team-board';
import { postponement, updateEvent } from '#lib/server/services/team-events';
import { calendarOf, eventPage, readEvent, reader } from '#lib/server/team-pages';

export const load = async ({ locals, params }) => {
	const { board, event } = await eventPage(locals.user, params.id, 'director');
	if (!isEventOpen(event)) error(409, 'Cet événement est terminé ou annulé.');
	const { moving, redoable } = postponement(board, event);
	const brief = (list: typeof moving) =>
		list.sort(byDue).map(({ id, title, dueDate }) => ({ id, title, dueDate }));
	return {
		id: event.id,
		today: board.today,
		school: (await calendarOf(addDays(board.today, -365), addDays(board.today, 730))).school,
		people: choosable(board, event.responsibleId),
		values: {
			name: event.name,
			startDate: event.startDate,
			endDate: event.endDate,
			responsibleId: event.responsibleId
		},
		moving: brief(moving),
		redoable: brief(redoable)
	};
};

export const actions = {
	default: action(async (data, { locals, params, cookies }) => {
		const id = Number(params.id);
		const { shift } = parse({ shift: checkbox }, data);
		const { moved } = await updateEvent(reader(locals.user), id, readEvent(data), {
			shift,
			redoIds: data.getAll('redo').map(Number)
		});
		redirectWith(
			cookies,
			`/actions/evenements/${id}`,
			moved
				? `Événement modifié, ${plural(moved, 'échéance décalée', 'échéances décalées')}.`
				: 'Événement modifié.'
		);
	})
};
