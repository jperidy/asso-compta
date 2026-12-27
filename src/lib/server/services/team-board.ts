import {
	byDue,
	isLate,
	isOpen,
	isPressing,
	minutesLeft,
	riskDays,
	riskOf,
	wasDoneLate,
	blockerOf,
	type ActionFacts,
	type Around
} from '#lib/domain/actions';
import { addDays, today as currentDay } from '#lib/domain/dates';
import type { EventFacts } from '#lib/domain/team-events';
import { db } from '../db';
import { BusinessError } from '../errors';
import { listMembers, nobody, viewerAmong, type Member, type Reader, type Viewer } from './team';

export interface BoardAction extends ActionFacts {
	description: string;
	spentMinutes: number | null;
	cancelReason: string;
	proposedId: number | null;
	repeated: boolean;
	watcherIds: number[];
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
	around: Around;
}

/** Seen by nobody in particular without a `user`: a scheduled task reads it for each person in turn */
export async function loadBoard(user: Reader | null, today = currentDay()): Promise<Board> {
	const people = await listMembers();
	const [rows, events, absences] = await Promise.all([
		db().teamAction.findMany({
			include: {
				slots: { select: { date: true, minutes: true }, orderBy: { date: 'asc' } },
				watchers: { select: { memberId: true } },
				maintenances: { select: { equipment: { select: { id: true, name: true } } } }
			}
		}),
		db().teamEvent.findMany({ orderBy: { startDate: 'asc' } }),
		db().workDay.findMany({
			where: { absence: { not: '' }, date: { gte: today, lte: addDays(today, riskDays) } },
			select: { employeeId: true, date: true }
		})
	]);
	const members = new Map(people.map((member) => [member.id, member]));
	const actions = new Map(
		rows.map(({ watchers, maintenances, ...row }) => [
			row.id,
			{
				...row,
				watcherIds: watchers.map((watcher) => watcher.memberId),
				equipment: maintenances.map((maintenance) => maintenance.equipment.name),
				equipmentIds: maintenances.map((maintenance) => maintenance.equipment.id)
			} as BoardAction
		])
	);
	const away = new Set(absences.map((day) => `${day.employeeId}|${day.date}`));
	const board: Board = {
		today,
		viewer: user ? viewerAmong(people, user) : nobody,
		members,
		actions,
		events: new Map(events.map((event) => [event.id, event])),
		around: {
			today,
			byId: actions,
			isAway: (memberId, date) => away.has(`${members.get(memberId)?.employeeId}|${date}`)
		}
	};
	return seenBy(board, board.viewer);
}

/** The same board as someone else sees it */
export function seenBy(board: Board, viewer: Viewer): Board {
	const seen = { ...board, viewer };
	seen.around = { ...board.around, isPrivate: (action) => !seesTime(seen, action) };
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
	const blocker = blockerOf(action, around.byId);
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
		doneDate: action.doneDate,
		estimatedMinutes: action.estimatedMinutes,
		waitReason: action.waitReason,
		remindDate: action.remindDate,
		cancelReason: action.cancelReason,
		repeatMonths: action.repeatMonths,
		required: action.required,
		afterEvent: action.afterEvent,
		equipment: action.equipment,
		responsible: personView(board, action.responsibleId),
		proposed: personView(board, action.proposedId),
		relay: relay === 'direction' ? 'La direction' : relay ? board.members.get(relay)!.name : '',
		event: event ? { id: event.id, name: event.name, startDate: event.startDate } : null,
		parent: parent ? { id: parent.id, title: parent.title } : null,
		blocker: blocker ? { id: blocker.id, title: blocker.title, dueDate: blocker.dueDate } : null,
		slots: time ? action.slots : [],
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
