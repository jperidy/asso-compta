import { redirect } from '@sveltejs/kit';
import { byDue, isLate, isOpen, minutesLeft } from '#lib/domain/actions';
import { addDays, isIsoDate } from '#lib/domain/dates';
import { capitalize } from '#lib/domain/day-names';
import { withOrigin } from '#lib/domain/navigation';
import { isMovable, isTray, roomOf, trayOf, trays, type Tray } from '#lib/domain/planning';
import { schoolOn, schoolText } from '#lib/domain/school-holidays';
import { datesBetween, weekStart } from '#lib/domain/worktime';
import { BusinessError } from '#lib/server/errors';
import { action } from '#lib/server/forms';
import {
	daysOfMembers,
	firstDay,
	freeReserved,
	loadUntil,
	mayPlan,
	moveSlot,
	mustAsk,
	placeAction,
	removeSlot
} from '#lib/server/services/planning';
import { canEdit, personView } from '#lib/server/services/team-board';
import { board as boardFor, calendarOf, reader } from '#lib/server/team-pages';

export const load = async ({ locals, url }) => {
	const board = await boardFor(locals.user);
	const { viewer, today } = board;
	const query = url.searchParams;
	if (!viewer.contributes) redirect(303, '/actions/pilotage');
	const asked = query.get('semaine') ?? '';
	const toPlace = board.actions.get(Number(query.get('placer')));
	if (toPlace && !isIsoDate(asked)) {
		// The week stays in the address: placing the work must not move to another one
		const target = new URL(url);
		target.searchParams.set('semaine', weekStart(await firstDay(board, toPlace)));
		redirect(303, target.pathname + target.search);
	}
	const week = weekStart(isIsoDate(asked) ? asked : today);
	const end = addDays(week, 6);
	const dates = datesBetween(week, end);
	const all = [...board.actions.values()];
	const open = all.filter(isOpen);

	const reachable = [...board.members.values()].filter((member) => mayPlan(board, member.id));
	const busy = (id: number) =>
		all.some(
			(one) =>
				one.responsibleId === id &&
				(isOpen(one) || one.slots.some((slot) => slot.date >= week && slot.date <= end))
		);
	const everyone = query.has('tous');
	const usual = reachable.filter(
		(member) =>
			member.id === viewer.memberId ||
			busy(member.id) ||
			(member.available && member.employeeId !== null)
	);
	const people = (
		everyone ? reachable.filter((one) => one.available || usual.includes(one)) : usual
	)
		// Those with hours first
		.sort((a, b) => Number(b.employeeId !== null) - Number(a.employeeId !== null));
	const [days, loads, calendar] = await Promise.all([
		daysOfMembers(board, people, week, end),
		Promise.all(people.map((member) => loadUntil(board, member, end))),
		calendarOf(week, end)
	]);

	const waiting = open
		.filter(
			(one) =>
				minutesLeft(one) > 0 &&
				(!one.responsibleId || (mayPlan(board, one.responsibleId) && canEdit(board, one)))
		)
		.sort(byDue);
	const setOf = (key: Tray) => waiting.filter((one) => trayOf(one, end) === key);
	const keys = Object.keys(trays) as Tray[];
	const picked = waiting.find((one) => one.id === Number(query.get('placer'))) ?? null;
	const wanted = query.get('liste') ?? '';
	const tray = isTray(wanted)
		? wanted
		: picked
			? trayOf(picked, end)
			: (keys.find((key) => setOf(key).length) ?? 'donner');
	const card = (one: (typeof waiting)[number]) => ({
		id: one.id,
		title: one.title,
		dueDate: one.dueDate,
		late: isLate(one, today),
		minutesLeft: minutesLeft(one),
		responsible: personView(board, one.responsibleId),
		proposed: personView(board, one.proposedId)
	});

	return {
		today,
		week,
		director: viewer.director,
		mayReserve: reachable.some((one) => one.employeeId !== null && one.available),
		tray,
		counts: keys.map((key) => ({ key, label: trays[key].label, count: setOf(key).length })),
		about: trays[tray].about,
		waiting: setOf(tray).map(card),
		picked: picked && card(picked),
		everyone,
		others: reachable.filter((one) => one.available && !people.includes(one)).length,
		dates: dates.map((date) => ({
			date,
			holiday: calendar.holidays[date] ?? '',
			school: schoolText(schoolOn(calendar.school, date))
		})),
		people: people.map((member, index) => {
			const cells = days.get(member.id)!;
			const own = all.filter((one) => one.responsibleId === member.id);
			const limited = cells.some((day) => day.planned !== null);
			return {
				id: member.id,
				name: member.name,
				limited,
				load: loads[index]!,
				planned: cells.reduce((sum, day) => sum + (day.planned ?? 0), 0),
				placed: cells.reduce((sum, day) => sum + day.placed, 0),
				days: cells.map((day) => ({
					date: day.date,
					planned: day.planned,
					room: roomOf(day),
					placed: day.placed,
					absent: day.absent,
					blocks: day.blocks,
					returning: day.coming,
					/** Work can be put there */
					open: day.date >= today && day.planned !== 0,
					coming: day.date >= today,
					slots: own.flatMap((one) =>
						one.status === 'CANCELLED'
							? []
							: one.slots
									.filter((slot) => slot.date === day.date)
									.map((slot) => ({
										id: one.id,
										title: one.title,
										nature: one.nature,
										minutes: slot.minutes,
										movable: isOpen(one) && canEdit(board, one) && isMovable(one, day.date, today)
									}))
					),
					due: own
						.filter((one) => one.dueDate === day.date && isOpen(one))
						.map((one) => ({ id: one.id, title: one.title, late: isLate(one, today) }))
				}))
			};
		})
	};
};

/** `12|2027-04-06`: the number of a person or an action, and a day */
function pair(data: FormData, name: string): [number, string] {
	const [id, date = ''] = String(data.get(name) ?? '').split('|');
	if (!Number(id)) throw new BusinessError('Choisissez un jour.');
	return [Number(id), date];
}

export const actions = {
	place: action(async (data, { locals }) => {
		const [memberId, date] = pair(data, 'cell');
		const id = Number(data.get('action'));
		return { done: `${capitalize(await placeAction(reader(locals.user), id, memberId, date))}.` };
	}),
	move: action(async (data, { locals, url }) => {
		const [id, from] = pair(data, 'slot');
		const [, to] = pair(data, 'cell');
		if (await mustAsk(reader(locals.user), id, from, to)) {
			const query = new URLSearchParams(url.searchParams);
			query.delete('/move');
			redirect(
				303,
				withOrigin(
					`/actions/fiche/${id}/reporter?du=${from}&au=${to}`,
					`${url.pathname}${query.size ? `?${query}` : ''}`
				)
			);
		}
		return { done: `${capitalize(await moveSlot(reader(locals.user), id, from, to))}.` };
	}),
	remove: action(async (data, { locals }) => {
		await removeSlot(reader(locals.user), ...pair(data, 'slot'));
		return { done: 'Travail remis dans « À placer ».' };
	}),
	free: action(async (data, { locals }) => {
		await freeReserved(reader(locals.user), Number(data.get('block')));
		return { done: 'Réservation retirée.' };
	})
};
