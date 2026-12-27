import { redirect } from '@sveltejs/kit';
import { byDue, isOpen, minutesLeft } from '#lib/domain/actions';
import { addDays, isIsoDate } from '#lib/domain/dates';
import { isEnabled } from '#lib/domain/modules';
import { coversDay } from '#lib/domain/team-events';
import { schoolOn, schoolText } from '#lib/domain/school-holidays';
import { datesBetween, weekStart } from '#lib/domain/worktime';
import { disabledModules } from '#lib/server/organization';
import { isRelay, viewAction, viewActions } from '#lib/server/services/team-board';
import { daysOfMembers } from '#lib/server/services/planning';
import { daysOf } from '#lib/server/services/worktime';
import { board as boardFor, calendarOf } from '#lib/server/team-pages';

/** How far ahead work still to be placed is shown */
const placeDays = 60;

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	const { viewer, today } = board;
	// Someone who only reads has no agenda of their own
	if (!viewer.memberId) redirect(303, '/actions/pilotage');
	const me = board.members.get(viewer.memberId)!;
	const asked = url.searchParams.get('semaine') ?? '';
	const from = weekStart(isIsoDate(asked) ? asked : today);
	const to = addDays(from, 6);
	const worktime = me.employeeId !== null && isEnabled('/temps', await disabledModules());
	const hours = worktime ? await daysOf(me.employeeId!, from, to) : [];
	const all = [...board.actions.values()];
	const mine = all.filter((action) => action.responsibleId === me.id);
	const [calendar, planned] = await Promise.all([
		calendarOf(from, to),
		daysOfMembers(board, [me], from, to)
	]);
	const cells = planned.get(me.id)!;
	const watched = all.filter(
		(action) =>
			action.watcherIds.includes(me.id) &&
			action.responsibleId !== me.id &&
			isOpen(action) &&
			!isRelay(board, action)
	);
	const views = viewActions(board, mine);
	return {
		today,
		week: from,
		pressing: views.filter((action) => action.pressing),
		relayed: viewActions(
			board,
			all.filter((action) => isOpen(action) && isRelay(board, action))
		),
		toPlace: mine
			.filter((action) => minutesLeft(action) > 0 && action.dueDate <= addDays(today, placeDays))
			.sort(byDue)
			.map((action) => viewAction(board, action)),
		/** Due later than that, only counted: the list is in Pilotage */
		laterCount: mine.filter(
			(action) => isOpen(action) && action.dueDate > addDays(today, placeDays)
		).length,
		memberId: me.id,
		contributes: viewer.contributes,
		watched: viewActions(board, watched),
		days: datesBetween(from, to).map((date) => {
			const day = hours.find((entry) => entry.date === date);
			return {
				date,
				plannedMinutes: day && !day.absence ? day.plannedMinutes : null,
				worktime,
				blocks: cells.find((cell) => cell.date === date)?.blocks ?? [],
				coming: cells.find((cell) => cell.date === date)?.coming ?? [],
				absence: day?.absence ?? '',
				holiday: calendar.holidays[date] ?? '',
				school: schoolText(schoolOn(calendar.school, date)),
				events: [...board.events.values()]
					.filter((event) => !event.cancelReason && coversDay(event, date))
					.map(({ id, name }) => ({ id, name })),
				slots: mine.flatMap((action) =>
					action.status === 'CANCELLED'
						? []
						: action.slots
								.filter((slot) => slot.date === date)
								.map(({ minutes }) => ({ id: action.id, title: action.title, minutes }))
				),
				due: views
					.filter((action) => action.dueDate === date && action.status !== 'CANCELLED')
					.map(({ id, title, late, open }) => ({ id, title, late, open }))
			};
		})
	};
};
