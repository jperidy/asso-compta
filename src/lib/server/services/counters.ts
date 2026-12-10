import { db } from '../db';
import { countOpen } from './bank';
import { cashBook } from './cash';
import { dueEquipment } from './inventory';

/** What waits for someone behind each entry of the menu, by the link it points to */
export async function menuCounters() {
	const [toPay, toCollect, cash, bank, equipment] = await Promise.all([
		db().purchase.count({ where: { paymentDate: null, cancelledAt: null } }),
		db().salesDocument.count({
			where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' }
		}),
		cashBook(),
		countOpen(),
		dueEquipment()
	]);
	return {
		'/depenses': toPay,
		'/ventes?type=factures': toCollect,
		'/caisse': cash.pending.length + cash.counts.filter((count) => count.needsNote).length,
		'/banque': bank,
		'/inventaire': equipment.length
	} as Record<string, number>;
}
