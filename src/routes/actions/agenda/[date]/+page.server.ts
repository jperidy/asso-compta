import { error } from '@sveltejs/kit';
import { comingDates } from '#lib/domain/actions';
import { isIsoDate } from '#lib/domain/dates';
import { schoolOn, schoolText } from '#lib/domain/school-holidays';
import { coversDay } from '#lib/domain/team-events';
import { comesBack, seesTime, viewActions } from '#lib/server/services/team-board';
import { board as boardFor, calendarOf } from '#lib/server/team-pages';

export const load = async ({ locals, params: { date } }) => {
	if (!isIsoDate(date)) error(404, 'Ce jour n’existe pas.');
	const board = await boardFor(locals.user);
	const calendar = await calendarOf(date, date);
	const actions = [...board.actions.values()].filter((action) => action.status !== 'CANCELLED');
	const slotOn = (id: number) => board.actions.get(id)!.slots.find((slot) => slot.date === date);
	return {
		date,
		contributes: board.viewer.contributes,
		holiday: calendar.holidays[date] ?? '',
		school: schoolText(schoolOn(calendar.school, date)),
		events: [...board.events.values()]
			.filter((event) => !event.cancelReason && coversDay(event, date))
			.map(({ id, name }) => ({ id, name })),
		due: viewActions(
			board,
			actions.filter((action) => action.dueDate === date)
		),
		coming: actions
			.filter((action) => comesBack(action) && comingDates(action, [date], board.today).length)
			.map(({ id, title }) => ({ id, title })),
		work: viewActions(
			board,
			actions.filter((action) => seesTime(board, action) && slotOn(action.id))
		).map((action) => ({ action, minutes: slotOn(action.id)!.minutes }))
	};
};
