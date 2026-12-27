import { db, type Tx } from '../db';
import { BusinessError } from '../errors';

/**
 * A maintenance entrusted to someone: the action owns the date and the text, and its end writes the
 * journal of the equipment. The planned line keeps the number of the action.
 */
interface Owner {
	id: number;
	title: string;
	dueDate: string;
}

const present = { state: { not: 'DISPOSED' } } as const;

/** The lines planned with this one, on every record, that no action follows yet */
export async function freeMaintenances(eventId: number, tx: Tx = db() as unknown as Tx) {
	const source = await tx.equipmentEvent.findFirst({
		where: { id: eventId, planned: true, actionId: null }
	});
	if (!source) return [];
	const { date, kind, label } = source;
	return tx.equipmentEvent.findMany({
		where: { planned: true, actionId: null, date, kind, label, equipment: present }
	});
}

/** The action takes care of exactly these records; `fromId` is the maintenance it was made from */
export async function coverEquipment(
	tx: Tx,
	action: Owner,
	equipmentIds: number[],
	fromId: number | null = null
) {
	const ids = [...new Set(equipmentIds)];
	const linked = await tx.equipmentEvent.findMany({
		where: { actionId: action.id, planned: true }
	});
	// Unticked: its maintenance stays planned in the inventory, followed by nobody
	await tx.equipmentEvent.updateMany({
		where: { actionId: action.id, planned: true, equipmentId: { notIn: ids } },
		data: { actionId: null }
	});
	const missing = ids.filter((id) => !linked.some((line) => line.equipmentId === id));
	const found = await tx.equipment.count({ where: { id: { in: missing }, ...present } });
	if (found !== missing.length) {
		throw new BusinessError('Un des matériels choisis n’existe plus ou est sorti du parc.');
	}
	const free = fromId ? await freeMaintenances(fromId, tx) : [];
	const { title: label, dueDate: date, id: actionId } = action;
	for (const equipmentId of missing) {
		const line = free.find((one) => one.equipmentId === equipmentId);
		if (line) {
			await tx.equipmentEvent.update({ where: { id: line.id }, data: { actionId } });
		} else {
			await tx.equipmentEvent.create({
				data: { equipmentId, kind: 'MAINTENANCE', label, date, planned: true, actionId }
			});
		}
	}
	await followAction(tx, action);
}

export async function followAction(tx: Tx, { id, title, dueDate }: Owner) {
	await tx.equipmentEvent.updateMany({
		where: { actionId: id, planned: true },
		data: { label: title, ...(dueDate && { date: dueDate }) }
	});
}

/** The action is done: each planned line becomes a line of the journal */
export async function writeJournal(tx: Tx, actionId: number, date: string, comment: string) {
	const lines = await tx.equipmentEvent.findMany({ where: { actionId, planned: true } });
	for (const { id, notes } of lines) {
		await tx.equipmentEvent.update({
			where: { id },
			data: { planned: false, date, notes: [notes, comment.trim()].filter(Boolean).join('\n') }
		});
	}
}

/** The action is open again: what its end wrote is to be done again, unless a cost was noted since */
export async function reopenMaintenances(tx: Tx, actionId: number) {
	const action = await tx.teamAction.findUniqueOrThrow({ where: { id: actionId } });
	if (action.status !== 'DONE') return;
	await tx.equipmentEvent.updateMany({
		where: {
			actionId,
			planned: false,
			date: action.doneDate,
			costCents: null,
			purchaseId: null,
			transactionId: null
		},
		data: { planned: true, date: action.dueDate || action.doneDate }
	});
}

/** The next action of a repetition takes care of the same records */
export async function passMaintenances(tx: Tx, fromId: number, next: Owner) {
	const { count } = await tx.equipmentEvent.updateMany({
		where: { actionId: fromId, planned: true },
		data: { actionId: next.id }
	});
	const done = await tx.equipmentEvent.findMany({
		where: { actionId: fromId, planned: false, equipment: present },
		distinct: ['equipmentId']
	});
	for (const { equipmentId, kind } of done) {
		await tx.equipmentEvent.create({
			data: {
				equipmentId,
				kind,
				label: next.title,
				date: next.dueDate,
				planned: true,
				actionId: next.id
			}
		});
	}
	if (count) await followAction(tx, next);
}

/** The action is called off: the maintenance stays planned, and is followed in the inventory again */
export const releaseMaintenances = (tx: Tx, actionIds: number[]) =>
	tx.equipmentEvent.updateMany({
		where: { actionId: { in: actionIds }, planned: true },
		data: { actionId: null }
	});
