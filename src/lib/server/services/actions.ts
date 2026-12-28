import { weekStart } from '#lib/domain/worktime';
import {
	byDue,
	daysBetween,
	isLate,
	isOpen,
	missedDates,
	movedDue,
	movedOnce,
	nextDue,
	nextSlots,
	repeatDayOf,
	usualMinutes,
	type ActionNature
} from '#lib/domain/actions';
import { addDays, isIsoDate, today as currentDay } from '#lib/domain/dates';
import { firstTurn, hasOwnDays, repeats, type Repetition } from '#lib/domain/repetition';
import { shortDay } from '#lib/domain/day-names';
import { isMovable } from '#lib/domain/planning';
import { isEventOpen } from '#lib/domain/team-events';
import { currentActor } from '../actor';
import { levelOnApp } from '#lib/domain/permissions';
import { db, type Tx } from '../db';
import {
	coverEquipment,
	followAction,
	membersOf,
	passMaintenances,
	releaseLeft,
	reopenMaintenances,
	writeJournal
} from './action-maintenance';
import { BusinessError } from '../errors';
import { copyDocuments } from './attachments';
import { listMembers, viewerAmong, type Reader } from './team';
import {
	actionOf,
	canEdit,
	canTake,
	childrenOf,
	isRelay,
	leadsEvent,
	loadBoard,
	nextDate,
	type Board,
	type BoardAction
} from './team-board';

export type EventRole = 'required' | 'useful' | 'after';

export interface ActionInput {
	title: string;
	description: string;
	nature: ActionNature;
	/** The person chosen: the lead of an event only proposes someone else; undefined when not asked */
	personId?: number | null | undefined;
	dueDate: string;
	estimatedMinutes: number;
	watcherIds: number[];
	eventId: number | null;
	role: EventRole;
	repetition: Repetition;
	/** The actions it waits for */
	afterIds: number[];
	/** The records it takes care of; undefined when the form did not ask */
	equipmentIds?: number[];
	/** Among them, the parks, ensembles and families ticked as a whole */
	groupKeys?: string[];
	/** The planned maintenance it is made from */
	maintenanceId?: number | null;
}

export const note = (tx: Tx, actionId: number, text: string) =>
	tx.teamActionNote.create({
		data: { actionId, text: text.slice(0, 2000), authorName: currentActor()?.name ?? '' }
	});

const refuse = (message: string, field?: string): never => {
	throw new BusinessError(message, field);
};

export function editable(board: Board, id: number) {
	const action = actionOf(board, id);
	if (!canEdit(board, action)) refuse('Cette action est suivie par quelqu’un d’autre.');
	return action;
}

const openOnly = { status: { in: ['TODO', 'DOING', 'WAIT'] as ('TODO' | 'DOING' | 'WAIT')[] } };

/** Two people closing the same action at once: only the first one does it */
async function change(
	tx: Tx,
	id: number,
	data: Parameters<Tx['teamAction']['updateMany']>[0]['data']
) {
	const { count } = await tx.teamAction.updateMany({ where: { id, ...openOnly }, data });
	if (!count) refuse('Cette action est déjà terminée.');
}

/** The event may have been closed or called off since the page was read */
export async function openEvent(
	tx: Tx,
	id: number,
	data: Parameters<Tx['teamEvent']['updateMany']>[0]['data']
) {
	const { count } = await tx.teamEvent.updateMany({
		where: { id, closedOn: '', cancelReason: '' },
		data
	});
	if (!count) refuse('Ce projet est terminé ou annulé.');
}

/** What has to be finished before an action can be */
const prerequisites = (board: Board, action: BoardAction) => [
	...action.afterIds,
	...childrenOf(board, action.id).map((child) => child.id)
];

/** Whether waiting for `afterId` would make two actions wait for each other */
export function waitsInCircle(
	board: Board,
	id: number | null,
	parentId: number | null,
	afterId: number
) {
	const seen = new Set<number>();
	const queue = [afterId];
	for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
		if (next === id || next === parentId) return true;
		const action = board.actions.get(next);
		if (!action || seen.has(next)) continue;
		seen.add(next);
		queue.push(...prerequisites(board, action));
	}
	return false;
}

/** Who is in charge once the form is sent, according to who sends it */
function choosePerson(board: Board, input: ActionInput, current?: BoardAction) {
	const { viewer, members } = board;
	const personId =
		input.personId === undefined && !viewer.director
			? (current?.responsibleId ?? viewer.memberId)
			: (input.personId ?? null);
	const kept = [current?.responsibleId, current?.proposedId];
	if (personId && !kept.includes(personId) && !members.get(personId)?.available) {
		refuse('Choisissez une personne de la liste.', 'personId');
	}
	if (viewer.director) {
		return {
			responsibleId: personId,
			proposedId: personId ? null : (current?.proposedId ?? null)
		};
	}
	if (current?.responsibleId) {
		return { responsibleId: current.responsibleId, proposedId: null };
	}
	if (current || leadsEvent(board, input.eventId)) {
		return personId === viewer.memberId
			? { responsibleId: personId, proposedId: null }
			: { responsibleId: null, proposedId: personId };
	}
	if (input.personId && input.personId !== viewer.memberId) {
		refuse(
			'Vous proposez quelqu’un seulement pour un projet dont vous êtes responsable.',
			'personId'
		);
	}
	if (!viewer.memberId) refuse('Votre compte ne fait pas partie de l’équipe.');
	return { responsibleId: viewer.memberId, proposedId: null };
}

function checkInput(
	board: Board,
	input: ActionInput,
	current: BoardAction | null,
	parent: BoardAction | null
) {
	const { viewer, events, actions } = board;
	if (!input.title.trim()) refuse('Dites ce qu’il faut faire.', 'title');
	if (input.dueDate && !isIsoDate(input.dueDate)) refuse('Indiquez une date valide.', 'dueDate');
	if (input.estimatedMinutes <= 0) {
		refuse('Durée estimée : écrivez par exemple 2 h ou 45 min.', 'estimated');
	}
	const equipped = input.equipmentIds?.length ?? current?.equipmentIds.length ?? 0;
	if (equipped && !input.dueDate) {
		refuse('Indiquez l’échéance : le matériel est suivi à cette date.', 'dueDate');
	}
	if (input.eventId && input.eventId !== current?.eventId) {
		const event = events.get(input.eventId);
		if (!event || !isEventOpen(event)) refuse('Ce projet est terminé ou annulé.', 'eventId');
	}
	if (!viewer.director) {
		if (current?.required && (input.role !== 'required' || input.eventId !== current.eventId)) {
			refuse('Cette action est indispensable à son projet : voyez avec la direction.', 'role');
		}
		if (input.role === 'required' && !current?.required && input.eventId) {
			refuse('Seule la direction rend une action indispensable.', 'role');
		}
	}
	if (parent?.dueDate && input.dueDate > parent.dueDate) {
		refuse(
			`L’échéance dépasse celle de l’action principale (${shortDay(parent.dueDate)}).`,
			'dueDate'
		);
	}
	if (current && input.dueDate) {
		const later = childrenOf(board, current.id).some(
			(child) => isOpen(child) && child.dueDate > input.dueDate
		);
		if (later)
			refuse('Une sous-action finit après cette échéance : avancez-la d’abord.', 'dueDate');
	}
	for (const afterId of input.afterIds) {
		if (current?.afterIds.includes(afterId)) continue;
		const before = actions.get(afterId);
		if (!before) return refuse('Choisissez les actions attendues dans la liste.', 'afterIds');
		if (!isOpen(before)) refuse(`« ${before.title} » est déjà terminée.`, 'afterIds');
		if (waitsInCircle(board, current?.id ?? null, parent?.id ?? null, afterId)) {
			refuse(`Cette action et « ${before.title} » s’attendraient l’une l’autre.`, 'afterIds');
		}
	}
	const { repeatUntil } = input.repetition;
	if (!parent && repeatUntil) {
		if (!isIsoDate(repeatUntil)) refuse('Indiquez une date valide.', 'until');
		if (input.dueDate && repeatUntil < input.dueDate) {
			refuse('La répétition s’arrêterait avant l’échéance.', 'until');
		}
	}
}

/** A sub-action comes back with its main action */
const repeatData = (rule: Repetition, parent: BoardAction | null) => ({
	repeatDays: parent ? 0 : rule.repeatDays,
	repeatMonths: parent ? 0 : rule.repeatMonths,
	repeatWeekdays: parent ? '' : rule.repeatWeekdays,
	repeatRank: parent ? 0 : rule.repeatRank,
	repeatUntil: parent ? '' : rule.repeatUntil
});

/** « The last Tuesday » says when the first one is: nobody has to look for it */
const withDueDate = (input: ActionInput, parent: BoardAction | null, today: string): ActionInput =>
	!parent && !input.dueDate && hasOwnDays(input.repetition)
		? { ...input, dueDate: firstTurn(input.repetition, today) }
		: input;

const sameRule = (a: Repetition, b: Repetition) =>
	a.repeatDays === b.repeatDays &&
	a.repeatMonths === b.repeatMonths &&
	a.repeatWeekdays === b.repeatWeekdays &&
	a.repeatRank === b.repeatRank;

/** A group stays followed as long as everything it holds is ticked */
async function groupData(tx: Tx, input: ActionInput) {
	if (!input.equipmentIds) return {};
	const kept: string[] = [];
	for (const key of new Set(input.groupKeys ?? [])) {
		const members = await membersOf(tx, [key]);
		if (members.length && members.every((id) => input.equipmentIds!.includes(id))) kept.push(key);
	}
	return { equipmentGroups: kept.join(',') };
}

const waitedFor = (ids: number[]) => [...new Set(ids)].map((beforeId) => ({ beforeId }));

const roleData = (role: EventRole, eventId: number | null) => ({
	required: eventId !== null && role === 'required',
	afterEvent: eventId !== null && role === 'after'
});

/** Taking care of equipment writes in the inventory */
function checkEquipment(user: Reader, input: ActionInput) {
	if (input.equipmentIds && !mayCoverEquipment(user)) {
		refuse('Votre accès ne permet pas de choisir le matériel.');
	}
}

export const mayCoverEquipment = ({ access }: Reader) =>
	['limited', 'write'].includes(levelOnApp(access, 'materiel') ?? '');

const watchersOf = (board: Board, ids: number[], responsibleId: number | null) =>
	[...new Set(ids)].filter((id) => id !== responsibleId && board.members.has(id));

export async function createAction(
	user: Reader,
	asked: ActionInput,
	parentId: number | null = null,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	if (!board.viewer.contributes) refuse('Votre accès ne permet pas de créer une action.');
	const parent = parentId ? editable(board, parentId) : null;
	if (parent?.parentId) refuse('Une sous-action n’a pas de sous-actions.');
	if (parent && !isOpen(parent)) refuse('L’action principale est terminée.');
	const input = withDueDate(asked, parent, today);
	checkEquipment(user, input);
	const eventId = parent ? parent.eventId : input.eventId;
	const checked = { ...input, eventId };
	checkInput(board, checked, null, parent);
	const people = choosePerson(board, checked);
	return db().$transaction(async (tx) => {
		if (eventId && !parent) await openEvent(tx, eventId, { id: eventId });
		const action = await tx.teamAction.create({
			data: {
				title: input.title.trim(),
				description: input.description,
				nature: input.nature,
				dueDate: input.dueDate,
				estimatedMinutes: input.estimatedMinutes,
				...repeatData(input.repetition, parent),
				...(await groupData(tx, input)),
				befores: { create: waitedFor(input.afterIds) },
				eventId,
				parentId,
				...people,
				...roleData(input.role, eventId),
				...(people.responsibleId !== board.viewer.memberId && { assignedOn: today }),
				watchers: {
					create: watchersOf(board, input.watcherIds, people.responsibleId).map((memberId) => ({
						memberId
					}))
				}
			}
		});
		if (input.equipmentIds?.length) {
			await coverEquipment(tx, action, input.equipmentIds, input.maintenanceId);
		}
		await note(tx, action.id, 'Action créée');
		return action;
	});
}

/** Once put off, only the time left goes to someone else: the days already worked stay out of it */
function timeLeft(action: BoardAction, today: string) {
	const over = action.slots.filter((slot) => !isMovable(action, slot.date, today));
	if (!over.length) return {};
	return {
		estimatedMinutes: action.estimatedMinutes - over.reduce((sum, one) => sum + one.minutes, 0),
		firstEstimatedMinutes: usualMinutes(action)
	};
}

/** The days planned were those of the former responsible; returns the work to be planned again */
async function freeDays(tx: Tx, action: BoardAction, today: string) {
	await tx.teamActionSlot.deleteMany({ where: { actionId: action.id } });
	return action.slots
		.filter((slot) => slot.date >= today)
		.reduce((sum, slot) => sum + slot.minutes, 0);
}

export async function updateAction(
	user: Reader,
	id: number,
	asked: ActionInput,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const current = editable(board, id);
	if (!isOpen(current)) refuse('Rouvrez l’action avant de la modifier.');
	const parent = current.parentId ? actionOf(board, current.parentId) : null;
	const input = withDueDate(asked, parent, today);
	checkEquipment(user, input);
	const eventId = parent ? parent.eventId : input.eventId;
	checkInput(board, { ...input, eventId }, current, parent);
	const people = choosePerson(board, { ...input, eventId }, current);
	const stillLate =
		current.status === 'DOING' && current.dueDate !== '' && input.dueDate > current.dueDate;
	// A later date saved by mistake, then put right
	const onTime =
		input.dueDate !== current.dueDate && input.dueDate !== '' && input.dueDate <= current.lateSince;
	const name = (memberId: number | null) =>
		memberId ? board.members.get(memberId)!.name : 'à désigner';
	const changes = [
		...(current.dueDate !== input.dueDate
			? [`échéance du ${shortDay(current.dueDate)} au ${shortDay(input.dueDate)}`]
			: []),
		...(current.responsibleId !== people.responsibleId
			? [`responsable : de ${name(current.responsibleId)} à ${name(people.responsibleId)}`]
			: [])
	];
	return db().$transaction(async (tx) => {
		await change(tx, id, { title: input.title });
		const lost =
			current.responsibleId !== people.responsibleId ? await freeDays(tx, current, today) : 0;
		await tx.teamAction.update({
			where: { id },
			data: {
				title: input.title.trim(),
				description: input.description,
				nature: input.nature,
				estimatedMinutes: input.estimatedMinutes,
				...repeatData(input.repetition, parent),
				...(await groupData(tx, input)),
				...(input.estimatedMinutes !== current.estimatedMinutes
					? { firstEstimatedMinutes: 0 }
					: current.responsibleId !== people.responsibleId && timeLeft(current, today)),
				...(onTime && { lateSince: '' }),
				...(stillLate && { lateSince: current.lateSince || current.dueDate }),
				befores: { deleteMany: {}, create: waitedFor(input.afterIds) },
				eventId,
				...people,
				...(current.responsibleId !== people.responsibleId &&
					handed(board, current, people.responsibleId, today)),
				...roleData(input.role, eventId),
				...movedDue(current, input.dueDate),
				...(sameRule(current, input.repetition)
					? current.dueDate !== input.dueDate && movedOnce(current, input.dueDate)
					: { rhythmDate: '', repeatDay: 0 }),
				...(current.dueDate !== input.dueDate &&
					board.viewer.memberId !== current.responsibleId && { movedOn: today }),
				watchers: {
					deleteMany: {},
					create: watchersOf(board, input.watcherIds, people.responsibleId).map((memberId) => ({
						memberId
					}))
				}
			}
		});
		const owner = { id, title: input.title.trim(), dueDate: input.dueDate };
		if (input.equipmentIds) await coverEquipment(tx, owner, input.equipmentIds);
		else await followAction(tx, owner);
		if (current.eventId !== eventId) {
			await tx.teamAction.updateMany({ where: { parentId: id }, data: { eventId } });
		}
		await note(tx, id, `Modifiée${changes.length ? ` : ${changes.join(', ')}` : ''}`);
		return { lostMinutes: lost, stillLate };
	});
}

/**
 * Whoever receives it and whoever had it read it in their next summary, unless they did it themselves.
 * Given twice before that summary, it was taken from the first one, unless the second already worked on it
 */
function handed({ viewer }: Board, action: BoardAction, toId: number | null, today: string) {
	const untouched = !action.slots.length && action.status === 'TODO';
	const untold = untouched && action.formerId && action.formerOn >= weekStart(today);
	const formerId = untold ? action.formerId : action.responsibleId;
	const told = formerId === toId || formerId === viewer.memberId ? null : formerId;
	return {
		assignedOn: toId && toId !== viewer.memberId ? today : '',
		formerId: told,
		formerOn: told ? today : ''
	};
}

/** Gives several actions to one person, from the steering page or a proposal */
export async function assignActions(
	user: Reader,
	ids: number[],
	memberId: number,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	if (!board.viewer.director) refuse('Seule la direction confie une action à quelqu’un.');
	const member = board.members.get(memberId);
	if (!member?.available) refuse('Choisissez une personne de la liste.', 'personId');
	if (!ids.length) refuse('Cochez au moins une action.');
	const chosen = [...new Set(ids)]
		.map((id) => actionOf(board, id))
		.filter((action) => isOpen(action) && action.responsibleId !== memberId);
	return db().$transaction(async (tx) => {
		let lostMinutes = 0;
		for (const action of chosen) {
			lostMinutes += await freeDays(tx, action, today);
			await give(tx, board, action, memberId);
		}
		return { count: chosen.length, name: member!.name, lostMinutes };
	});
}

/** Only if nobody received it or closed it in the meantime */
export async function give(tx: Tx, board: Board, action: BoardAction, memberId: number) {
	const { id, responsibleId } = action;
	const nameOf = (member: number) => board.members.get(member)!.name;
	const { count } = await tx.teamAction.updateMany({
		where: { id, responsibleId, ...openOnly },
		data: {
			responsibleId: memberId,
			proposedId: null,
			...handed(board, action, memberId, board.today),
			...timeLeft(action, board.today)
		}
	});
	if (!count) refuse(`« ${action.title} » vient de changer de responsable ou d’être terminée.`);
	await tx.teamActionWatcher.deleteMany({ where: { actionId: id, memberId } });
	await note(
		tx,
		id,
		responsibleId
			? `Responsable : de ${nameOf(responsibleId)} à ${nameOf(memberId)}`
			: `Responsable : ${nameOf(memberId)}`
	);
}

export async function takeAction(user: Reader, id: number) {
	const board = await loadBoard(user);
	const action = actionOf(board, id);
	if (!canTake(board, action)) refuse('Cette action a déjà un responsable.');
	const { memberId } = board.viewer;
	await db().$transaction((tx) => give(tx, board, action, memberId!));
}

export async function confirmProposal(user: Reader, id: number) {
	const action = actionOf(await loadBoard(user), id);
	if (!action.proposedId || action.responsibleId) refuse('Personne n’est proposé.');
	return assignActions(user, [id], action.proposedId!);
}

export async function startAction(user: Reader, id: number) {
	editable(await loadBoard(user), id);
	await db().$transaction(async (tx) => {
		await change(tx, id, { status: 'DOING', waitReason: '', remindDate: '' });
		await note(tx, id, 'Statut : en cours');
	});
}

export async function waitAction(
	user: Reader,
	id: number,
	{ reason, remindDate }: { reason: string; remindDate: string },
	today = currentDay()
) {
	editable(await loadBoard(user, today), id);
	if (!reason.trim()) refuse('Dites ce qu’on attend.', 'reason');
	if (!isIsoDate(remindDate) || remindDate < today) {
		refuse('La date de relance est aujourd’hui ou plus tard.', 'remindDate');
	}
	await db().$transaction(async (tx) => {
		await change(tx, id, { status: 'WAIT', waitReason: reason.trim(), remindDate });
		await note(tx, id, `En attente : ${reason.trim()}, relance le ${shortDay(remindDate)}`);
	});
}

const missedText = (dates: string[]) =>
	!dates.length
		? ''
		: dates.length === 1
			? `. Non faite le ${shortDay(dates[0]!)}`
			: `. Non faite ${dates.length} fois, du ${shortDay(dates[0]!)} au ${shortDay(dates.at(-1)!)}`;

/** What the next one waits for: the next turn of the repeated actions this one waited for */
function nextBefores(board: Board, action: BoardAction) {
	return action.afterIds.flatMap((id) => {
		const before = board.actions.get(id);
		if (!before?.repeated) return [];
		const [next] = [...board.actions.values()]
			.filter(
				(one) =>
					one.id !== action.id &&
					isOpen(one) &&
					one.title === before.title &&
					one.dueDate > before.dueDate &&
					sameRule(one, before)
			)
			.sort(byDue);
		return next ? [next.id] : [];
	});
}

/** The steps come back with their main action, as long before it, and in the same order */
async function repeatChildren(
	tx: Tx,
	board: Board,
	action: BoardAction,
	next: { id: number; dueDate: string },
	still: (id: number | null) => number | null,
	today: string
) {
	const children = childrenOf(board, action.id).filter((child) => child.status !== 'CANCELLED');
	const copies = new Map<number, number>();
	// Counted from its usual day: put off once, it did not take its steps along
	const usual = action.rhythmDate || action.dueDate;
	const shift = usual ? daysBetween(usual, next.dueDate) : null;
	for (const child of children) {
		const moved = child.dueDate && shift !== null ? addDays(child.dueDate, shift) : '';
		const wanted = moved && moved < today ? today : moved;
		const copy = await tx.teamAction.create({
			data: {
				title: child.title,
				description: child.description,
				nature: child.nature,
				responsibleId: still(child.responsibleId),
				proposedId: still(child.proposedId),
				dueDate: wanted > next.dueDate ? next.dueDate : wanted,
				estimatedMinutes: usualMinutes(child),
				equipmentGroups: child.groupKeys.join(','),
				parentId: next.id,
				watchers: { create: child.watcherIds.filter(still).map((memberId) => ({ memberId })) }
			}
		});
		copies.set(child.id, copy.id);
		await copyDocuments(tx, child.id, copy.id);
		await passMaintenances(tx, child.id, copy, child.groupKeys);
		await note(tx, copy.id, 'Créée par répétition');
	}
	for (const child of children) {
		const befores = child.afterIds.flatMap((id) => copies.get(id) ?? []);
		if (!befores.length) continue;
		await tx.teamAction.update({
			where: { id: copies.get(child.id)! },
			data: { befores: { create: waitedFor(befores) } }
		});
	}
}

/** The next one of a repeated action, created once whatever happens to this one */
export async function repeat(tx: Tx, board: Board, action: BoardAction, today: string) {
	const { members } = board;
	if (!repeats(action)) return null;
	const { count } = await tx.teamAction.updateMany({
		where: { id: action.id, repeated: false },
		data: { repeated: true }
	});
	if (!count) return null;
	// Someone who left does not receive the next one
	const still = (id: number | null) => (id && members.get(id)?.available ? id : null);
	const planned = action.rhythmDate || action.dueDate || action.doneDate || today;
	const responsibleId = still(action.responsibleId);
	const dueDate = nextDate({ ...board, today }, { ...action, responsibleId });
	if (!dueDate) return null;
	const turn = nextDue(action, today);
	// Placing a short action again every day or every week would take longer than doing it
	const slots =
		action.repeatDays > 0 && action.slots.length > 0 && responsibleId !== null
			? nextSlots(action, dueDate, today, (date) => board.worksOn(responsibleId, date))
			: [];
	const missed = missedDates(action, dueDate, today, (date) =>
		board.worksOn(action.responsibleId, date)
	);
	const next = await tx.teamAction.create({
		data: {
			title: action.title,
			description: action.description,
			nature: action.nature,
			responsibleId,
			proposedId: still(action.proposedId),
			dueDate,
			estimatedMinutes: usualMinutes(action),
			repeatDays: action.repeatDays,
			repeatMonths: action.repeatMonths,
			repeatWeekdays: action.repeatWeekdays,
			repeatRank: action.repeatRank,
			repeatUntil: action.repeatUntil,
			repeatDay: action.repeatRank ? 0 : repeatDayOf(action, planned),
			// A daily one put off by days without hours: it comes back earlier when they change
			...(action.repeatDays === 1 && turn !== dueDate && { rhythmDate: turn }),
			equipmentGroups: action.groupKeys.join(','),
			befores: { create: waitedFor(nextBefores(board, action)) },
			slots: { create: slots },
			watchers: { create: action.watcherIds.filter(still).map((memberId) => ({ memberId })) }
		}
	});
	await passMaintenances(tx, action.id, next, action.groupKeys);
	await copyDocuments(tx, action.id, next.id);
	await repeatChildren(tx, board, action, next, still, today);
	await note(tx, next.id, `Créée par répétition${missedText(missed)}`);
	return next;
}

export interface FinishInput {
	doneDate: string;
	/** Optional: never copied to the worked hours */
	spentMinutes: number | null;
	comment: string;
}

export async function finishAction(
	user: Reader,
	id: number,
	input: FinishInput,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const action = editable(board, id);
	const { doneDate, spentMinutes, comment } = input;
	if (!isIsoDate(doneDate) || doneDate > today) {
		refuse('La date de réalisation est aujourd’hui ou avant.', 'doneDate');
	}
	if (childrenOf(board, id).some(isOpen)) refuse('Finissez d’abord les sous-actions.');
	return db().$transaction(async (tx) => {
		await change(tx, id, {
			status: 'DONE',
			doneDate,
			spentMinutes,
			waitReason: '',
			remindDate: ''
		});
		await tx.teamActionSlot.deleteMany({ where: { actionId: id, date: { gt: today } } });
		await writeJournal(tx, id, doneDate, comment);
		await note(tx, id, `Faite${comment.trim() ? ` : ${comment.trim()}` : ''}`);
		const next = await repeat(tx, board, { ...action, doneDate }, today);
		await releaseLeft(tx, id);
		return { nextDate: next?.dueDate ?? '' };
	});
}

export async function cancelAction(
	user: Reader,
	id: number,
	{ reason, skip }: { reason: string; skip: boolean },
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const action = editable(board, id);
	if (!reason.trim()) refuse('Dites pourquoi.', 'reason');
	return db().$transaction(async (tx) => {
		// With its unfinished sub-actions, which make no sense without it
		const dropped = [action, ...childrenOf(board, id).filter(isOpen)];
		for (const one of dropped) await cancelOne(tx, one.id, reason.trim(), today);
		// The direction calling it off says that the event can do without it
		if (board.viewer.director) {
			await tx.teamAction.updateMany({
				where: { id: { in: dropped.map((one) => one.id) } },
				data: { waived: true }
			});
		}
		const next = skip ? await repeat(tx, board, action, today) : null;
		return { nextDate: next?.dueDate ?? '' };
	});
}

export async function cancelOne(tx: Tx, id: number, reason: string, today: string) {
	await change(tx, id, {
		status: 'CANCELLED',
		cancelReason: reason,
		waitReason: '',
		remindDate: ''
	});
	await tx.teamActionSlot.deleteMany({ where: { actionId: id, date: { gte: today } } });
	await note(tx, id, `Annulée : ${reason}`);
}

/** Called off by someone else, an indispensable action worries its event until the direction agrees */
export async function waiveAction(user: Reader, id: number) {
	const board = await loadBoard(user);
	const { status, required } = actionOf(board, id);
	if (!board.viewer.director || status !== 'CANCELLED' || !required) {
		refuse('Seule la direction décide de se passer d’une action indispensable.');
	}
	await db().$transaction(async (tx) => {
		await tx.teamAction.update({ where: { id }, data: { waived: true } });
		await note(tx, id, 'Le projet peut s’en passer');
	});
}

export async function reopenAction(user: Reader, id: number) {
	const board = await loadBoard(user);
	const action = editable(board, id);
	if (isOpen(action)) refuse('Cette action n’est pas terminée.');
	const parent = action.parentId ? board.actions.get(action.parentId) : null;
	if (parent && !isOpen(parent)) refuse('Rouvrez d’abord l’action principale.');
	await db().$transaction(async (tx) => {
		await reopenIn(tx, id);
		await note(tx, id, 'Rouverte');
	});
}

export async function reopenIn(tx: Tx, id: number) {
	await reopenMaintenances(tx, id);
	await tx.teamAction.update({
		where: { id },
		data: { status: 'TODO', doneDate: '', spentMinutes: null, cancelReason: '', waived: false }
	});
}

/** The maintenances were noted as done in the inventory: an action with none left is done too */
export async function finishFromInventory(
	tx: Tx,
	board: Board,
	actionIds: number[],
	doneDate: string,
	today: string
) {
	for (const id of new Set(actionIds)) {
		const action = board.actions.get(id);
		if (!action || !isOpen(action) || childrenOf(board, id).some(isOpen)) continue;
		if (
			await tx.equipmentEvent.count({
				where: { actionId: id, planned: true, equipment: { state: { not: 'DISPOSED' } } }
			})
		)
			continue;
		await change(tx, id, { status: 'DONE', doneDate, waitReason: '', remindDate: '' });
		await tx.teamActionSlot.deleteMany({ where: { actionId: id, date: { gt: today } } });
		await note(tx, id, 'Faite, notée depuis l’inventaire');
		await repeat(tx, board, { ...action, doneDate }, today);
		await releaseLeft(tx, id);
	}
}

/** Anyone who takes part in the actions may add to the follow-up */
export async function addNote(user: Reader, id: number, text: string) {
	const board = await loadBoard(user);
	actionOf(board, id);
	if (!board.viewer.contributes) refuse('Votre accès ne permet pas d’ajouter une note.');
	if (!text.trim()) refuse('Écrivez la note.', 'text');
	await db().$transaction((tx) => note(tx, id, text.trim()));
}

export const notesOf = (actionId: number) =>
	db().teamActionNote.findMany({ where: { actionId }, orderBy: { id: 'desc' } });

/** How far ahead an action nobody has is counted as waiting for someone */
export const unassignedDays = 30;

/** What waits in the menu: mine and those I follow for someone, then the rest for the direction */
export async function actionCounters(user: Reader, today = currentDay()) {
	const people = await listMembers({ refresh: false });
	const viewer = viewerAmong(people, user);
	if (!viewer.contributes) return {};
	const members = new Map(people.map((member) => [member.id, member]));
	const rows = await db().teamAction.findMany({
		where: {
			...openOnly,
			OR: [
				{ dueDate: { not: '', lt: today } },
				{ lateSince: { not: '' } },
				{ status: 'WAIT', remindDate: { not: '', lte: today } },
				{ responsibleId: null, dueDate: { not: '', lte: addDays(today, unassignedDays) } }
			]
		},
		select: {
			status: true,
			dueDate: true,
			lateSince: true,
			responsibleId: true,
			eventId: true,
			event: { select: { id: true, responsibleId: true } }
		}
	});
	const events = new Map(rows.flatMap(({ event }) => (event ? [[event.id, event] as const] : [])));
	const board = { viewer, members, events };
	const mine = rows.filter(
		(row) =>
			(viewer.memberId !== null && row.responsibleId === viewer.memberId) ||
			(isLate(row, today) && isRelay(board, row))
	);
	const rest = rows.filter(
		(row) => !mine.includes(row) && (isLate(row, today) || row.responsibleId === null)
	);
	return {
		'/actions': mine.length,
		...(viewer.director && { '/actions/pilotage': rest.length })
	} as Record<string, number>;
}
