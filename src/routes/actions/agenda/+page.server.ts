import { actionNatures, comingDates } from '#lib/domain/actions';
import { addDays, today as currentDay } from '#lib/domain/dates';
import { groupPeriods, schoolOn, schoolText, schoolZones } from '#lib/domain/school-holidays';
import { coversDay } from '#lib/domain/team-events';
import { monthWeeks } from '#lib/domain/worktime';
import { firstSchoolHolidays } from '#lib/server/services/school-holidays';
import { choosable, comesBack, seesTime } from '#lib/server/services/team-board';
import { board as boardFor, calendarOf } from '#lib/server/team-pages';

const kinds = ['evenements', ...Object.keys(actionNatures), 'travail'];
const shownFirst = kinds.filter((kind) => kind !== 'travail');

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	firstSchoolHolidays();
	const query = url.searchParams;
	const asked = query.get('mois') ?? '';
	const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : currentDay().slice(0, 7);
	// Unticked boxes are not sent: the form says it was used
	const chosen = query.has('choix');
	const shown = chosen
		? kinds.filter((kind) => query.getAll('montrer').includes(kind))
		: shownFirst;
	const zones = chosen
		? schoolZones.filter((zone) => query.getAll('zone').includes(zone))
		: [...schoolZones];
	const person = query.get('personne') ?? '';
	const actions = [...board.actions.values()].filter(
		(action) =>
			action.status !== 'CANCELLED' &&
			shown.includes(action.nature) &&
			(!person ||
				(person === 'aucune'
					? !action.responsibleId
					: action.responsibleId === Number(person) || action.watcherIds.includes(Number(person))))
	);
	const calendar = await calendarOf(`${month}-01`, addDays(`${month}-28`, 7));
	const day = (date: string) => ({
		date,
		holiday: calendar.holidays[date] ?? '',
		school: schoolText(schoolOn(calendar.school, date, zones)),
		items: [
			...(shown.includes('evenements')
				? [...board.events.values()]
						.filter((event) => !event.cancelReason && coversDay(event, date))
						.map(({ id, name }) => ({
							key: `e${id}`,
							href: `/actions/evenements/${id}`,
							text: name,
							nature: 'EVENT' as const,
							minutes: 0,
							state: ''
						}))
				: []),
			...actions
				.filter((action) => action.dueDate === date)
				.map((action) => ({
					key: `a${action.id}`,
					href: `/actions/fiche/${action.id}`,
					text: action.title,
					nature: action.nature,
					minutes: 0,
					state: action.status === 'DONE' ? 'faite' : date < board.today ? 'en retard' : ''
				})),
			// Every day would fill the month: only the weekly ones
			...actions
				.filter((action) => action.repeatDays === 7 && comesBack(action))
				.filter((action) => comingDates(action, [date], board.today).length)
				.map((action) => ({
					key: `r${action.id}`,
					href: `/actions/fiche/${action.id}`,
					text: action.title,
					nature: action.nature,
					minutes: 0,
					state: 'à venir'
				})),
			...(shown.includes('travail')
				? actions
						.filter((action) => seesTime(board, action))
						.flatMap((action) =>
							action.slots
								.filter((slot) => slot.date === date)
								.map((slot) => ({
									key: `s${action.id}`,
									href: `/actions/fiche/${action.id}`,
									text: action.title,
									nature: action.nature,
									minutes: slot.minutes,
									state: ''
								}))
						)
				: [])
		]
	});
	return {
		today: board.today,
		month,
		contributes: board.viewer.contributes,
		filters: { person, shown, zones: zones as string[], chosen },
		people: choosable(board),
		school: groupPeriods(
			calendar.school.filter(
				(one) =>
					(zones as string[]).includes(one.zone) &&
					one.startDate.slice(0, 7) <= month &&
					one.endDate.slice(0, 7) >= month
			)
		),
		weeks: monthWeeks(month).map((week) => week.map((date) => (date ? day(date) : null)))
	};
};
