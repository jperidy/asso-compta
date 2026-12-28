import {
	byDue,
	comingWork,
	latenessText,
	longestRest,
	isLate,
	isMisplaced,
	isOpen,
	isPressing,
	minutesLeft,
	nextDue,
	riskDays,
	riskOf,
	wasDoneLate,
	blockersOf,
	calledOffBefore,
	type ActionFacts,
	type Around
} from '#lib/domain/actions';
import { addDays, today as currentDay } from '#lib/domain/dates';
import { repeats, repetitionText } from '#lib/domain/repetition';
import { isEnabled } from '#lib/domain/modules';
import { datesBetween, isLeave } from '#lib/domain/worktime';
import { disabledModules } from '../organization';
import type { EventFacts } from '#lib/domain/team-events';
import { db } from '../db';
import { BusinessError } from '../errors';
import { listMembers, nobody, viewerAmong, type Member, type Reader, type Viewer } from './team';

export interface BoardAction extends ActionFacts {
	description: string;
	spentMinutes: number | null;
	cancelReason: string;
	proposedId: number | null;
	assignedOn: string;
	movedOn: string;
	formerId: number | null;
	formerOn: string;
	repeated: boolean;
	watcherIds: number[];
	/** Keys of the parks, ensembles and families it covers entirely */
	groupKeys: string[];
	/** The equipment still to be done */
	equipmentLeft: string[];
	equipmentLeftIds: number[];
	/** Names of the equipment the action takes care of */
	equipment: string[];
	equipmentIds: number[];
}

export interface BoardEvent extends EventFacts {
	responsibleId: number;
	keepNote: string;
	changeNote: string;
}

/** Everything the pages of the actions are drawn from, seen by one person */
export interface Board {
	today: string;
	viewer: Viewer;
	members: Map<number, Member>;
	actions: Map<number, BoardAction>;
	events: Map<number, BoardEvent>;
	/** Whether someone has hours that day, as far as it is known */
	worksOn: (memberId: number | null, date: string) => boolean;
	around: Around;
}

/** Once each: opened again after a cost was noted, a record has a line done and another planned */
function equipmentOf(lines: { planned: boolean; equipment: { id: number; name: string } }[]) {
	const records = [...new Map(lines.map(({ equipment }) => [equipment.id, equipment])).values()];
	const left = new Set(lines.filter((line) => line.planned).map((line) => line.equipment.id));
	return {
		equipment: records.map((record) => record.name),
		equipmentIds: records.map((record) => record.id),
		equipmentLeft: records.filter((record) => left.has(record.id)).map((record) => record.name),
		equipmentLeftIds: [...left]
	};
}

/** Seen by nobody in particular without a `user`: a scheduled task reads it for each person in turn */
export async function loadBoard(user: Reader | null, today = currentDay()): Promise<Board> {
	const people = await listMembers();
	const worktime = isEnabled('/temps', await disabledModules());
	const soon = { gte: today, lte: addDays(today, riskDays) };
	// Behind, to say which turns were missed; ahead, to find the return of someone
	const known = { gte: addDays(today, -31), lte: addDays(today, longestRest) };
	const [rows, events, workDays, reserved] = await Promise.all([
		db().teamAction.findMany({
			include: {
				slots: { select: { date: true, minutes: true }, orderBy: { date: 'asc' } },
				watchers: { select: { memberId: true } },
				befores: { select: { beforeId: true } },
				maintenances: { select: { planned: true, equipment: { select: { id: true, name: true } } } }
			}
		}),
		db().teamEvent.findMany({ orderBy: { startDate: 'asc' } }),
		db().workDay.findMany({
			where: { date: known, ...(!worktime && { id: -1 }) },
			select: { employeeId: true, date: true, plannedMinutes: true, absence: true }
		}),
		db().reservedTime.findMany({ where: { date: soon } })
	]);
	const members = new Map(people.map((member) => [member.id, member]));
	const actions = new Map(
		rows.map(({ watchers, befores, maintenances, ...row }) => [
			row.id,
			{
				...row,
				watcherIds: watchers.map((watcher) => watcher.memberId),
				afterIds: befores.map((before) => before.beforeId),
				groupKeys: row.equipmentGroups.split(',').filter(Boolean),
				...equipmentOf(maintenances)
			} as BoardAction
		])
	);
	const days = new Map(workDays.map((day) => [`${day.employeeId}|${day.date}`, day]));
	const isSoon = (date: string) => date >= soon.gte && date <= soon.lte;
	const planned = new Set(
		workDays
			.filter((day) => day.plannedMinutes > 0 && isSoon(day.date))
			.map((day) => day.employeeId)
	);
	const lastKnown = new Map<number, string>();
	for (const { employeeId, date, plannedMinutes, absence } of workDays) {
		if ((plannedMinutes > 0 || absence) && date > (lastKnown.get(employeeId) ?? '')) {
			lastKnown.set(employeeId, date);
		}
	}
	const dayOf = (memberId: number, date: string) =>
		days.get(`${members.get(memberId)?.employeeId}|${date}`);
	/** Someone whose hours are not planned yet has no known limit */
	const hoursOn = (memberId: number, date: string) => {
		if (!isSoon(date)) return null;
		if (!planned.has(members.get(memberId)?.employeeId ?? 0)) return null;
		const day = dayOf(memberId, date);
		return day && !day.absence ? day.plannedMinutes : 0;
	};
	const taken = new Map<string, number>();
	const take = (memberId: number, date: string, minutes: number) => {
		const key = `${memberId}|${date}`;
		taken.set(key, (taken.get(key) ?? 0) + minutes);
	};
	for (const { memberId, date, minutes } of reserved) take(memberId, date, minutes);
	for (const { responsibleId, status, slots } of actions.values()) {
		if (!responsibleId || status === 'CANCELLED') continue;
		for (const { date, minutes } of slots) take(responsibleId, date, minutes);
	}
	/** Every day for a volunteer, and beyond the days already planned */
	const worksOn = (memberId: number | null, date: string) => {
		const until = lastKnown.get(members.get(memberId ?? 0)?.employeeId ?? 0);
		if (!memberId || !until || date > until || date < known.gte) return true;
		const day = dayOf(memberId, date);
		return Boolean(day && !day.absence && day.plannedMinutes > 0);
	};
	const soonDates = datesBetween(soon.gte, soon.lte);
	for (const action of actions.values()) {
		const { responsibleId, repeated } = action;
		if (!responsibleId || repeated) continue;
		const works = (date: string) => worksOn(responsibleId, date);
		for (const { date, minutes } of comingWork(action, soonDates, today, works)) {
			take(responsibleId, date, minutes);
		}
	}
	const board: Board = {
		today,
		viewer: user ? viewerAmong(people, user) : nobody,
		members,
		actions,
		events: new Map(events.map((event) => [event.id, event])),
		worksOn,
		around: {
			today,
			byId: actions,
			isAway: (memberId, date) => isLeave(dayOf(memberId, date)?.absence ?? ''),
			hoursOn,
			freeUntil: (memberId, date) =>
				datesBetween(today, date).reduce<number | null>((sum, day) => {
					const hours = hoursOn(memberId, day);
					return sum === null || hours === null
						? null
						: sum + Math.max(0, hours - (taken.get(`${memberId}|${day}`) ?? 0));
				}, 0)
		}
	};
	return seenBy(board, board.viewer);
}

/** The same board as someone else sees it */
export function seenBy(board: Board, viewer: Viewer): Board {
	const seen = { ...board, viewer };
	seen.around = { ...board.around, isPrivate: (action) => !seesHours(seen, action) };
	return seen;
}

type People = Pick<Board, 'viewer' | 'members'> & {
	events: Map<number, { responsibleId: number }>;
};
type Owned = Pick<ActionFacts, 'responsibleId' | 'eventId'>;

/** Who notes the progress for someone without an account: the lead of the event, else the direction */
export function relayOf(board: People, action: Owned): number | 'direction' | null {
	if (!action.responsibleId || board.members.get(action.responsibleId)?.hasAccount) return null;
	const lead = action.eventId ? board.events.get(action.eventId)?.responsibleId : undefined;
	return lead && board.members.get(lead)?.hasAccount ? lead : 'direction';
}

export function isRelay(board: People, action: Owned) {
	const relay = relayOf(board, action);
	const { viewer } = board;
	return relay === 'direction' ? viewer.director : relay !== null && relay === viewer.memberId;
}

/** Its next one is still to be created */
export const comesBack = (action: BoardAction) => repeats(action) && !action.repeated;

/** Empty when it does not come back any more */
export const nextDate = ({ worksOn, today }: Board, action: BoardAction) =>
	nextDue(action, today, (date) => worksOn(action.responsibleId, date));

export const leadsEvent = ({ viewer, events }: Board, eventId: number | null) =>
	eventId !== null &&
	viewer.memberId !== null &&
	events.get(eventId)?.responsibleId === viewer.memberId;

const isMine = ({ viewer }: Board, action: Owned) =>
	viewer.memberId !== null && action.responsibleId === viewer.memberId;

export function canEdit(board: Board, action: BoardAction) {
	if (!board.viewer.contributes) return false;
	return (
		board.viewer.director ||
		isMine(board, action) ||
		isRelay(board, action) ||
		(!action.responsibleId && leadsEvent(board, action.eventId))
	);
}

/** Planned work and time spent say how someone works: colleagues do not see them */
export const seesTime = (board: Board, action: Owned) =>
	board.viewer.director || isMine(board, action) || isRelay(board, action);

/** Leave and planned hours: whoever follows the action of an employee for them is still a colleague */
const seesHours = (board: Board, action: Owned) =>
	board.viewer.director ||
	isMine(board, action) ||
	(isRelay(board, action) && !board.members.get(action.responsibleId ?? 0)?.employeeId);

/** Someone may take an action nobody has */
export const canTake = ({ viewer }: Board, action: BoardAction) =>
	viewer.contributes && viewer.memberId !== null && isOpen(action) && !action.responsibleId;

export function actionOf(board: Board, id: number) {
	const action = board.actions.get(id);
	if (!action) throw new BusinessError('Cette action n’existe plus.');
	return action;
}

export const childrenOf = (board: Board, id: number) =>
	[...board.actions.values()].filter((action) => action.parentId === id).sort(byDue);

/** The unfinished actions waiting for this one */
export const waitingFor = (board: Board, id: number) =>
	[...board.actions.values()]
		.filter((action) => isOpen(action) && action.afterIds.includes(id))
		.sort(byDue);

/** Those with nothing else to wait for once this one is over, and who has them */
export const freedBy = (board: Board, id: number) =>
	waitingFor(board, id)
		.filter((action) => !blockersOf(action, board.around.byId).length)
		.map(({ title, responsibleId }) => {
			const name = board.members.get(responsibleId ?? 0)?.name;
			return `« ${title} »${name ? ` (${name})` : ''}`;
		});

export interface PersonView {
	id: number;
	name: string;
	hasAccount: boolean;
}

export const personView = (board: Board, id: number | null): PersonView | null => {
	const member = id ? board.members.get(id) : undefined;
	return member ? { id: member.id, name: member.name, hasAccount: member.hasAccount } : null;
};

/** What a page may show of an action to the person who reads it */
export function viewAction(board: Board, action: BoardAction) {
	const { today, around, viewer } = board;
	const parent = action.parentId ? board.actions.get(action.parentId) : undefined;
	const event = action.eventId ? board.events.get(action.eventId) : undefined;
	const relay = relayOf(board, action);
	const time = seesTime(board, action);
	return {
		id: action.id,
		title: action.title,
		nature: action.nature,
		status: action.status,
		open: isOpen(action),
		late: isLate(action, today),
		doneLate: wasDoneLate(action),
		risk: riskOf(action, around),
		pressing: time && isPressing(action, today),
		dueDate: action.dueDate,
		firstDueDate: action.firstDueDate,
		dueMoves: action.dueMoves,
		lateSince: action.lateSince,
		lateText: isLate(action, today) ? latenessText(action, today, time) : '',
		doneDate: action.doneDate,
		estimatedMinutes: action.estimatedMinutes,
		firstEstimatedMinutes: action.firstEstimatedMinutes,
		waitReason: action.waitReason,
		remindDate: action.remindDate,
		cancelReason: action.cancelReason,
		repetition: repetitionText(action),
		required: action.required,
		afterEvent: action.afterEvent,
		equipment: action.equipment,
		equipmentLeft: action.equipmentLeft,
		calledOff: calledOffBefore(action, around.byId).map(({ id, title }) => ({ id, title })),
		responsible: personView(board, action.responsibleId),
		proposed: personView(board, action.proposedId),
		/** To write to someone without an account, for whoever follows the action for them */
		contact: isRelay(board, action)
			? (board.members.get(action.responsibleId ?? 0)?.email ?? '')
			: '',
		canWaive: viewer.director && action.status === 'CANCELLED' && action.required && !action.waived,
		relay: relay === 'direction' ? 'La direction' : relay ? board.members.get(relay)!.name : '',
		event: event ? { id: event.id, name: event.name, startDate: event.startDate } : null,
		parent: parent ? { id: parent.id, title: parent.title } : null,
		blockers: blockersOf(action, around.byId).map(({ id, title, dueDate }) => ({
			id,
			title,
			dueDate
		})),
		slots: time
			? action.slots.map((slot) => ({
					...slot,
					misplaced:
						isOpen(action) && seesHours(board, action) && isMisplaced(action, slot.date, around)
				}))
			: [],
		minutesLeft: time ? minutesLeft(action) : 0,
		spentMinutes: time ? action.spentMinutes : null,
		seesTime: time,
		mine: isMine(board, action),
		canEdit: canEdit(board, action),
		canTake: canTake(board, action),
		canConfirm: viewer.director && isOpen(action) && !action.responsibleId && !!action.proposedId
	};
}

export type ActionView = ReturnType<typeof viewAction>;

export const viewActions = (board: Board, actions: Iterable<BoardAction>) =>
	[...actions].map((action) => viewAction(board, action)).sort(byDue);

/** The people an action can be given to, the one it already has included */
export const choosable = (board: Board, ...kept: (number | null | undefined)[]) =>
	[...board.members.values()]
		.filter((member) => member.available || kept.includes(member.id))
		.map(({ id, name }) => ({ id, name }));
