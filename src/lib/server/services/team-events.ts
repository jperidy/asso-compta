import { daysBetween, isOpen, movedDue } from '#lib/domain/actions';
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
import { cancelOne, note } from './actions';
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
	if (!event) throw new BusinessError('Cet événement n’existe plus.');
	return event;
}

export const actionsOf = (board: Board, eventId: number) =>
	[...board.actions.values()].filter((action) => action.eventId === eventId);

export const healthOf = (board: Board, event: BoardEvent) =>
	eventHealth(event, actionsOf(board, event.id), board.around);

function check(board: Board, input: EventInput, current?: BoardEvent) {
	if (!board.viewer.director) throw new BusinessError('Seule la direction gère les événements.');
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
	afterId?: number | null;
	watcherIds?: number[];
	/** A repeated action already has its next one: it joins the event instead of being doubled */
	existing?: { id: number; dueDate: string };
}

export function modelActions(board: Board, model: EventModel): ModelAction[] {
	if (!model) return [];
	if ('template' in model) return eventTemplates[model.template]?.actions ?? [];
	const event = eventOf(board, model.eventId);
	const nextOf = (action: BoardAction) =>
		action.repeated
			? [...board.actions.values()].find(
					(one) =>
						isOpen(one) &&
						one.eventId === null &&
						one.repeatMonths === action.repeatMonths &&
						one.title === action.title
				)
			: undefined;
	return actionsOf(board, event.id)
		.filter((action) => action.status !== 'CANCELLED')
		.map((action) => ({
			sourceId: action.id,
			existing: nextOf(action),
			parentId: action.parentId,
			afterId: action.afterId,
			title: action.title,
			description: action.description,
			nature: action.nature,
			// The planned date, not the day it was finally done; without one, that day
			offset: daysBetween(
				event.startDate,
				action.firstDueDate || action.dueDate || action.doneDate || event.startDate
			),
			estimatedMinutes: action.estimatedMinutes,
			required: action.required,
			afterEvent: action.afterEvent,
			responsibleId: board.members.get(action.responsibleId ?? 0)?.available
				? action.responsibleId
				: null,
			watcherIds: action.watcherIds.filter((id) => board.members.get(id)?.available)
		}))
		.sort((a, b) => a.offset - b.offset);
}

export async function createEvent(user: Reader, input: EventInput, model: EventModel) {
	const board = await loadBoard(user);
	check(board, input);
	const planned = modelActions(board, model);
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
				await note(tx, one.existing.id, `Rattachée à l’événement « ${event.name} »`);
				continue;
			}
			const responsibleId = one.responsibleId ?? null;
			const watchers = new Set(one.watcherIds ?? [event.responsibleId]);
			if (responsibleId) watchers.delete(responsibleId);
			const created = await tx.teamAction.create({
				data: {
					title: one.title,
					description: one.description ?? '',
					nature: one.nature,
					dueDate: addDays(event.startDate, one.offset),
					estimatedMinutes: one.estimatedMinutes,
					required: one.required,
					afterEvent: one.afterEvent,
					eventId: event.id,
					responsibleId,
					watchers: { create: [...watchers].map((memberId) => ({ memberId })) }
				}
			});
			if (one.sourceId) copies.set(one.sourceId, created.id);
			await note(
				tx,
				created.id,
				one.sourceId ? 'Reprise de l’édition précédente' : 'Créée depuis le modèle'
			);
		}
		for (const { sourceId, parentId, afterId } of planned) {
			const data = {
				parentId: (parentId && copies.get(parentId)) || null,
				afterId: (afterId && copies.get(afterId)) || null
			};
			if (sourceId && (data.parentId || data.afterId)) {
				await tx.teamAction.update({ where: { id: copies.get(sourceId)! }, data });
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

async function moveAction(tx: Tx, action: BoardAction, days: number, today: string, text: string) {
	const dueDate = action.dueDate ? addDays(action.dueDate, days) : '';
	await tx.teamAction.update({ where: { id: action.id }, data: movedDue(action, dueDate) });
	await tx.teamActionSlot.deleteMany({ where: { actionId: action.id, date: { gte: today } } });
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
	if (!isEventOpen(event)) throw new BusinessError('Cet événement est terminé ou annulé.');
	const days = daysBetween(event.startDate, input.startDate);
	const { moving, redoable } = postponement(board, event);
	await db().$transaction(async (tx) => {
		await tx.teamEvent.update({ where: { id }, data: eventData(input) });
		if (!days) return;
		if (move.shift) {
			for (const action of moving) {
				await moveAction(tx, action, days, today, 'Échéance décalée avec l’événement');
			}
		}
		for (const action of redoable.filter((one) => move.redoIds.includes(one.id))) {
			await tx.teamAction.update({
				where: { id: action.id },
				data: { status: 'TODO', doneDate: '', spentMinutes: null }
			});
			await moveAction(tx, action, days, today, 'À refaire : événement déplacé');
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
	if (!isEventOpen(event)) throw new BusinessError('Cet événement est terminé ou annulé.');
	if (!mayClose(board, event)) {
		throw new BusinessError(
			lastDay(event) >= today
				? 'Cet événement n’est pas encore passé.'
				: 'La direction ou le responsable de l’événement le clôt.'
		);
	}
	await db().teamEvent.update({ where: { id }, data: { closedOn: today, keepNote, changeNote } });
}

/** Its unfinished actions go with it, except those about equipment, which remain to be done */
export async function cancelEvent(user: Reader, id: number, reason: string, today = currentDay()) {
	const board = await loadBoard(user, today);
	if (!board.viewer.director) throw new BusinessError('Seule la direction gère les événements.');
	const event = eventOf(board, id);
	if (!isEventOpen(event)) throw new BusinessError('Cet événement est terminé ou annulé.');
	if (!reason.trim()) throw new BusinessError('Dites pourquoi.', 'reason');
	const open = actionsOf(board, id).filter(isOpen);
	const { kept, dropped } = splitOnCancel(open);
	await db().$transaction(async (tx) => {
		await tx.teamEvent.update({ where: { id }, data: { cancelReason: reason.trim() } });
		for (const action of dropped) {
			await cancelOne(tx, action.id, 'événement annulé', today);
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
			await note(tx, action.id, `Événement « ${event.name} » annulé : l’action reste à faire`);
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
