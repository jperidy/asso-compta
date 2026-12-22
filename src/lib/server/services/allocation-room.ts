import type { Tx } from '../db';

export interface RoomSource {
	purchaseId: number | null;
	transactionId: number | null;
}

/**
 * What an expense can still give to cost allocation. Only the natures marked for equipment count; a part
 * of the expense which became a value (an asset nature) is not in it. What the journals of the records
 * already took from the same expense (the cost of a repair) is taken out, so that nothing is counted twice.
 */
export async function room(tx: Tx, source: RoomSource, ignoringAllocation = 0) {
	const where = source.purchaseId
		? { purchaseId: source.purchaseId }
		: { transactionId: source.transactionId };
	let poolCents = 0;
	if (source.purchaseId) {
		const purchase = await tx.purchase.findUnique({
			where: { id: source.purchaseId },
			include: { lines: { include: { category: true } }, category: true }
		});
		if (purchase) {
			poolCents = purchase.lines.length
				? purchase.lines
						.filter((line) => line.category.onEquipment)
						.reduce((sum, line) => sum + line.amountCents, 0)
				: purchase.category.onEquipment
					? purchase.amountCents
					: 0;
		}
	} else if (source.transactionId) {
		const bank = await tx.bankTransaction.findUnique({ where: { id: source.transactionId } });
		poolCents = bank ? -bank.amountCents : 0;
	}
	const [allocated, events, values] = await Promise.all([
		tx.costAllocation.aggregate({
			where: { ...where, ...(ignoringAllocation ? { NOT: { id: ignoringAllocation } } : {}) },
			_sum: { amountCents: true }
		}),
		tx.equipmentEvent.aggregate({ where, _sum: { costCents: true } }),
		// A bank debit has no lines: a value linked to it takes its part of the amount
		source.transactionId
			? tx.assetLine.aggregate({ where, _sum: { amountCents: true } })
			: Promise.resolve({ _sum: { amountCents: 0 } })
	]);
	const usedCents =
		(allocated._sum.amountCents ?? 0) +
		(events._sum.costCents ?? 0) +
		(values._sum.amountCents ?? 0);
	return { poolCents, usedCents, remainingCents: poolCents - usedCents };
}

/** The smaller of two amounts left, in the sense of the expense; nothing if they disagree */
export const capped = (first: number, second: number) =>
	Math.sign(first) !== Math.sign(second) ? 0 : Math.abs(first) < Math.abs(second) ? first : second;
