import { readTarget, type AllocationKind } from '#lib/domain/allocation';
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
/** Followed by nobody. An action called off keeps its lines, to have them back if it is opened again */
const free = { OR: [{ actionId: null }, { action: { status: 'CANCELLED' as const } }] };

export const isFollowed = (action: { status: string } | null) =>
	action !== null && action.status !== 'CANCELLED';

/** The lines planned with this one, on every record, that no action follows yet */
export async function freeMaintenances(eventId: number, tx: Tx = db() as unknown as Tx) {
	const source = await tx.equipmentEvent.findFirst({
		where: { id: eventId, planned: true, ...free }
	});
	if (!source) return [];
	const { date, kind, label } = source;
	return tx.equipmentEvent.findMany({
		where: { planned: true, ...free, date, kind, label, equipment: present }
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
	// Those already noted as done for this action are not planned again
	const linked = await tx.equipmentEvent.findMany({ where: { actionId: action.id } });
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
	const source = fromId ? await freeMaintenances(fromId, tx) : [];
	if (fromId && !source.length) {
		throw new BusinessError('Cette maintenance est déjà confiée à quelqu’un, ou déjà faite.');
	}
	const { title: label, dueDate: date, id: actionId } = action;
	for (const equipmentId of missing) {
		// Unticked then ticked again: its maintenance is still planned
		const line =
			source.find((one) => one.equipmentId === equipmentId) ??
			(await tx.equipmentEvent.findFirst({
				where: { equipmentId, kind: 'MAINTENANCE', label, date, planned: true, ...free }
			}));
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
	const lines = await tx.equipmentEvent.findMany({
		where: { actionId, planned: true, equipment: present }
	});
	for (const { id, notes } of lines) {
		await tx.equipmentEvent.update({
			where: { id },
			data: {
				planned: false,
				date,
				notes: [notes, comment.trim()].filter(Boolean).join('\n').slice(0, 2000)
			}
		});
	}
}

/** A finished action leaves the lines of equipment gone from the fleet: they may come back */
export const releaseLeft = (tx: Tx, actionId: number) =>
	tx.equipmentEvent.updateMany({ where: { actionId, planned: true }, data: { actionId: null } });

/** The action is open again: what its end wrote is to be done again. A line with a cost stays, and another is planned */
export async function reopenMaintenances(tx: Tx, actionId: number) {
	const action = await tx.teamAction.findUniqueOrThrow({ where: { id: actionId } });
	if (action.status === 'CANCELLED') await followAction(tx, action);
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
	const kept = await tx.equipmentEvent.findMany({
		where: { actionId, planned: false, date: action.doneDate, equipment: present },
		distinct: ['equipmentId']
	});
	const again = await tx.equipmentEvent.findMany({ where: { actionId, planned: true } });
	for (const { equipmentId, kind } of kept) {
		if (again.some((line) => line.equipmentId === equipmentId)) continue;
		await tx.equipmentEvent.create({
			data: {
				equipmentId,
				kind,
				label: action.title,
				date: action.dueDate || action.doneDate,
				planned: true,
				actionId
			}
		});
	}
}

/** The equipment these parks, ensembles and families hold today */
export async function membersOf(tx: Tx, keys: string[]) {
	const targets = keys.flatMap((key) => readTarget(key) ?? []);
	const idsOf = (kind: AllocationKind) =>
		targets.filter((target) => target.kind === kind).map((target) => target.id);
	const assemblies = new Set(idsOf('ASSEMBLY'));
	for (let level = [...assemblies]; level.length;) {
		const inside = await tx.assembly.findMany({ where: { parentId: { in: level } } });
		level = inside.map((one) => one.id).filter((id) => !assemblies.has(id));
		for (const id of level) assemblies.add(id);
	}
	const found = await tx.equipment.findMany({
		where: {
			...present,
			OR: [
				{ fleetId: { in: idsOf('FLEET') } },
				{ categoryId: { in: idsOf('CATEGORY') } },
				{ assemblyId: { in: [...assemblies] } }
			]
		},
		select: { id: true }
	});
	return found.map((item) => item.id);
}

/** The next action of a repetition takes care of the same records */
export async function passMaintenances(
	tx: Tx,
	fromId: number,
	next: Owner,
	groupKeys: string[] = []
) {
	const moved = await tx.equipmentEvent.findMany({
		where: { actionId: fromId, planned: true, equipment: present }
	});
	await tx.equipmentEvent.updateMany({
		where: { id: { in: moved.map((line) => line.id) } },
		data: { actionId: next.id }
	});
	const done = await tx.equipmentEvent.findMany({
		where: {
			actionId: fromId,
			planned: false,
			equipment: present,
			equipmentId: { notIn: moved.map((line) => line.equipmentId) }
		},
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
	await followAction(tx, next);
	if (!groupKeys.length) return;
	const passed = await tx.equipmentEvent.findMany({ where: { actionId: next.id } });
	const members = await membersOf(tx, groupKeys);
	await coverEquipment(tx, next, [...passed.map((line) => line.equipmentId), ...members]);
}
