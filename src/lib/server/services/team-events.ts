import { usualMinutes, daysBetween, isOpen } from '#lib/domain/actions';
import { addDays, isIsoDate, today as currentDay } from '#lib/domain/dates';
import {
	eventHealth,
	eventTemplates,
	isEventOpen,
	lastDay,
	type PlannedAction
} from '#lib/domain/team-events';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { coverEquipment, followAction } from './action-maintenance';
import { cancelOne, note, openEvent, reopenIn, repeat } from './actions';
import { copyDocuments } from './attachments';
import type { Reader } from './team';
import { leadsEvent, loadBoard, type Board, type BoardAction, type BoardEvent } from './team-board';

export interface EventInput {
	name: string;
	startDate: string;
	endDate: string;
	responsibleId: number;
}

export function eventOf(board: Board, id: number): BoardEvent {
	const event = board.events.get(id);
	if (!event) throw new BusinessError('Ce projet n’existe plus.');
	return event;
}

export const actionsOf = (board: Board, eventId: number) =>
	[...board.actions.values()].filter((action) => action.eventId === eventId);

export const healthOf = (board: Board, event: BoardEvent) =>
	eventHealth(event, actionsOf(board, event.id), board.around);

function check(board: Board, input: EventInput, current?: BoardEvent) {
	if (!board.viewer.director) throw new BusinessError('Seule la direction gère les projets.');
	if (!input.name.trim()) throw new BusinessError('Indiquez le nom.', 'name');
	if (!isIsoDate(input.startDate)) throw new BusinessError('Indiquez la date.', 'startDate');
	if (input.endDate && (!isIsoDate(input.endDate) || input.endDate < input.startDate)) {
		throw new BusinessError('La fin est avant le début.', 'endDate');
	}
	const member = board.members.get(input.responsibleId);
	if (!member?.available && input.responsibleId !== current?.responsibleId) {
		throw new BusinessError('Choisissez une personne de la liste.', 'responsibleId');
	}
}

const eventData = (input: EventInput) => ({
	name: input.name.trim(),
	startDate: input.startDate,
	endDate: input.endDate === input.startDate ? '' : input.endDate,
	responsibleId: input.responsibleId
});

/** What an event can start from: a ready-made list, or a past edition with its distances to the day */
export type EventModel = { template: string } | { eventId: number } | null;

interface ModelAction extends PlannedAction {
	/** Number of the action copied, to keep what depends on what */
	sourceId?: number;
	parentId?: number | null;
	afterIds?: number[];
	watcherIds?: number[];
	equipmentIds?: number[];
	repeated?: boolean;
	/** A repeated action already has its next one: it joins the event instead of being doubled */
	existing?: { id: number; dueDate: string };
}

export function modelActions(board: Board, model: EventModel, startDate = ''): ModelAction[] {
	if (!model) return [];
	if ('template' in model) return eventTemplates[model.template]?.actions ?? [];
	const event = eventOf(board, model.eventId);
	const taken = new Set<number>();
	/** Only the one planned about when the new edition needs it, and once */
	const nextOf = (action: BoardAction, offset: number) => {
		if (!action.repeated || !startDate) return undefined;
		const wanted = addDays(startDate, offset);
		const next = [...board.actions.values()].find(
			(one) =>
				isOpen(one) &&
				one.eventId === null &&
				!taken.has(one.id) &&
				one.repeatMonths === action.repeatMonths &&
				one.repeatDays === action.repeatDays &&
				one.repeatWeekdays === action.repeatWeekdays &&
				one.repeatRank === action.repeatRank &&
				one.title === action.title &&
				one.dueDate !== '' &&
				(offset >= 0 || one.dueDate < startDate) &&
				Math.abs(daysBetween(one.dueDate, wanted)) <=
					action.repeatMonths * 15 + action.repeatDays / 2
		);
		if (next) taken.add(next.id);
		return next;
	};
	const offsetOf = (action: BoardAction) =>
		daysBetween(event.startDate, action.dueDate || action.doneDate || event.startDate);
	return actionsOf(board, event.id)
		.filter((action) => action.status !== 'CANCELLED')
		.map((action) => ({
			sourceId: action.id,
			existing: nextOf(action, offsetOf(action)),
			parentId: action.parentId,
			afterIds: action.afterIds,
			title: action.title,
			description: action.description,
			nature: action.nature,
			offset: offsetOf(action),
			estimatedMinutes: usualMinutes(action),
			required: action.required,
			afterEvent: action.afterEvent,
			responsibleId: board.members.get(action.responsibleId ?? 0)?.available
				? action.responsibleId
				: null,
			equipmentIds: action.equipmentIds,
			repeated: action.repeated,
			// The new lead takes the place of the former one
			watcherIds: action.watcherIds.filter(
				(id) => id !== event.responsibleId && board.members.get(id)?.available
			)
		}))
		.sort((a, b) => a.offset - b.offset);
}

export async function createEvent(
	user: Reader,
	input: EventInput,
	model: EventModel,
	/** Due dates already past become today: nobody starts late */
	catchUp = false,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	check(board, input);
	const planned = modelActions(board, model, input.startDate);
	const gone = new Set(
		(await db().equipment.findMany({ where: { state: 'DISPOSED' }, select: { id: true } })).map(
			({ id }) => id
		)
	);
	const here = (ids: number[]) => ids.filter((id) => !gone.has(id));
	const dueOf = (offset: number) => {
		const date = addDays(input.startDate, offset);
		return catchUp && date < today && input.startDate >= today ? today : date;
	};
	return db().$transaction(async (tx) => {
		const event = await tx.teamEvent.create({ data: eventData(input) });
		const copies = new Map<number, number>();
		for (const one of planned) {
			if (one.existing) {
				copies.set(one.sourceId!, one.existing.id);
				await tx.teamAction.update({
					where: { id: one.existing.id },
					data: { eventId: event.id, required: one.required, afterEvent: one.afterEvent }
				});
				await note(tx, one.existing.id, `Rattachée au projet « ${event.name} »`);
				continue;
			}
			const responsibleId = one.responsibleId ?? null;
			const watchers = new Set([event.responsibleId, ...(one.watcherIds ?? [])]);
			if (responsibleId) watchers.delete(responsibleId);
			const created = await tx.teamAction.create({
				data: {
					title: one.title,
					description: one.description ?? '',
					nature: one.nature,
					dueDate: dueOf(one.offset),
					estimatedMinutes: one.estimatedMinutes,
					required: one.required,
					afterEvent: one.afterEvent,
					eventId: event.id,
					responsibleId,
					...(responsibleId !== board.viewer.memberId && { assignedOn: today }),
					watchers: { create: [...watchers].map((memberId) => ({ memberId })) }
				}
			});
			if (one.sourceId) {
				copies.set(one.sourceId, created.id);
				await copyDocuments(tx, one.sourceId, created.id);
			}
			await coverEquipment(tx, created, here(one.equipmentIds ?? []));
			await note(
				tx,
				created.id,
				one.sourceId ? 'Reprise de l’édition précédente' : 'Créée depuis le modèle'
			);
		}
		for (const { sourceId, parentId, afterIds = [] } of planned) {
			if (!sourceId) continue;
			const actionId = copies.get(sourceId)!;
			const parent = parentId && copies.get(parentId);
			if (parent) {
				await tx.teamAction.update({ where: { id: actionId }, data: { parentId: parent } });
			}
			const befores = afterIds.flatMap((id) => copies.get(id) ?? []);
			for (const beforeId of befores) {
				const link = { actionId, beforeId };
				await tx.teamActionDependency.upsert({
					where: { actionId_beforeId: link },
					create: link,
					update: {}
				});
			}
		}
		return { id: event.id, count: planned.length };
	});
}

/** Moved to another day: the due dates that follow, and what was done and may have to be done again */
export function postponement(board: Board, event: BoardEvent) {
	const actions = actionsOf(board, event.id);
	return {
		moving: actions.filter((action) => isOpen(action) && action.dueDate),
		redoable: actions.filter((action) => action.status === 'DONE' && !action.afterEvent)
	};
}

export interface MoveInput {
	/** Shift the due dates of the unfinished actions by as many days as the event */
	shift: boolean;
	/** Finished actions to do again for the new date */
	redoIds: number[];
}

async function moveAction(
	tx: Tx,
	action: BoardAction,
	days: number,
	from: string,
	text: string,
	today: string,
	viewerId: number | null
) {
	const dueDate = action.dueDate ? addDays(action.dueDate, days) : '';
	// It follows its event: nobody put it off
	const { firstDueDate } = action;
	await tx.teamAction.update({
		where: { id: action.id },
		data: {
			dueDate,
			dueFollows: false,
			lateSince: '',
			rhythmDate: '',
			repeatDay: 0,
			firstDueDate: firstDueDate && addDays(firstDueDate, days),
			...(dueDate && action.responsibleId !== viewerId && { movedOn: today })
		}
	});
	await followAction(tx, { ...action, dueDate });
	await tx.teamActionSlot.deleteMany({ where: { actionId: action.id, date: { gte: from } } });
	await note(tx, action.id, text);
}

export async function updateEvent(
	user: Reader,
	id: number,
	input: EventInput,
	move: MoveInput,
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const event = eventOf(board, id);
	check(board, input, event);
	if (!isEventOpen(event)) throw new BusinessError('Ce projet est terminé ou annulé.');
	const days = daysBetween(event.startDate, input.startDate);
	const { moving, redoable } = postponement(board, event);
	await db().$transaction(async (tx) => {
		await openEvent(tx, id, eventData(input));
		if (!days) return;
		if (move.shift) {
			for (const action of moving) {
				await moveAction(
					tx,
					action,
					days,
					today,
					'Échéance décalée avec le projet',
					today,
					board.viewer.memberId
				);
			}
		}
		// A sub-action to do again also leaves its main action unfinished
		const chosen = redoable.filter((one) => move.redoIds.includes(one.id));
		const again = redoable.filter(
			(one) => chosen.includes(one) || chosen.some((child) => child.parentId === one.id)
		);
		for (const action of again) {
			await reopenIn(tx, action.id);
			await moveAction(
				tx,
				action,
				days,
				'',
				'À refaire : la date du projet a changé',
				today,
				board.viewer.memberId
			);
		}
	});
	return { moved: days && move.shift ? moving.length : 0 };
}

export const mayClose = (board: Board, event: BoardEvent) =>
	board.viewer.contributes &&
	isEventOpen(event) &&
	lastDay(event) < board.today &&
	(board.viewer.director || leadsEvent(board, event.id));

export async function closeEvent(
	user: Reader,
	id: number,
	{ keepNote, changeNote }: { keepNote: string; changeNote: string },
	today = currentDay()
) {
	const board = await loadBoard(user, today);
	const event = eventOf(board, id);
	if (!isEventOpen(event)) throw new BusinessError('Ce projet est terminé ou annulé.');
	if (!mayClose(board, event)) {
		throw new BusinessError(
			lastDay(event) >= today
				? 'La date visée n’est pas encore passée.'
				: 'La direction ou le responsable du projet le clôt.'
		);
	}
	await db().$transaction((tx) => openEvent(tx, id, { closedOn: today, keepNote, changeNote }));
}

/** Its unfinished actions go with it, except those about equipment, which remain to be done */
export async function cancelEvent(user: Reader, id: number, reason: string, today = currentDay()) {
	const board = await loadBoard(user, today);
	if (!board.viewer.director) throw new BusinessError('Seule la direction gère les projets.');
	const event = eventOf(board, id);
	if (!isEventOpen(event)) throw new BusinessError('Ce projet est terminé ou annulé.');
	if (!reason.trim()) throw new BusinessError('Dites pourquoi.', 'reason');
	const open = actionsOf(board, id).filter(isOpen);
	const { kept, dropped } = splitOnCancel(open);
	await db().$transaction(async (tx) => {
		await openEvent(tx, id, { cancelReason: reason.trim() });
		for (const action of dropped) {
			await cancelOne(tx, action.id, 'projet annulé', today);
			// The yearly check goes on, with or without this event
			await repeat(tx, board, action, today);
		}
		for (const action of kept) {
			const orphan = action.parentId !== null && !kept.some((one) => one.id === action.parentId);
			await tx.teamAction.update({
				where: { id: action.id },
				data: {
					eventId: null,
					required: false,
					afterEvent: false,
					...(orphan && { parentId: null })
				}
			});
			await note(tx, action.id, `Projet « ${event.name} » annulé : l’action reste à faire`);
		}
	});
	return { kept: kept.length, dropped: dropped.length };
}

/** An action about equipment stays, with its sub-actions */
export function splitOnCancel(actions: BoardAction[]) {
	const equipped = new Set(
		actions.filter((action) => action.equipment.length).map((action) => action.id)
	);
	const stays = ({ id, parentId }: BoardAction) =>
		equipped.has(id) || (parentId !== null && equipped.has(parentId));
	return {
		kept: actions.filter(stays),
		dropped: actions.filter((action) => !stays(action))
	};
}
