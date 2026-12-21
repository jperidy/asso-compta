import { db } from '../db';
import { countOpen } from './bank';
import { cashBook } from './cash';
import { countOpenReports, upcomingOperations } from './inventory';
import { groupOperations } from '#lib/domain/inventory';
import { canSee } from '#lib/domain/permissions';

/** What waits for someone behind each entry of the menu, by the link it points to */
export async function menuCounters() {
	const [toPay, toCollect, cash, bank, equipment, reports] = await Promise.all([
		db().purchase.count({ where: { paymentDate: null, cancelledAt: null } }),
		db().salesDocument.count({
			where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' }
		}),
		cashBook(),
		countOpen(),
		upcomingOperations(),
		countOpenReports()
	]);
	return {
		'/depenses': toPay,
		'/ventes?type=factures': toCollect,
		'/caisse': cash.pending.length + cash.counts.filter((count) => count.needsNote).length,
		'/banque/operations?etat=a-traiter': bank,
		'/inventaire': groupOperations(equipment).length + reports
	} as Record<string, number>;
}

const freshFor = 10_000;
let remembered: { at: number; value: Awaited<ReturnType<typeof menuCounters>> } | null = null;

/** Tells every server process when this browser last wrote: the memory of one is not shared */
export const writeCookie = 'written';

/** The menu is drawn on every page: the counters are kept a few seconds, and dropped after any write */
export async function cachedMenuCounters(since = 0) {
	if (remembered && remembered.at > since && Date.now() - remembered.at < freshFor) {
		return remembered.value;
	}
	const value = await menuCounters();
	remembered = { at: Date.now(), value };
	return value;
}

export const forgetMenuCounters = () => {
	remembered = null;
};

/** The counters of the entries a person may open: the others tell nothing they should know */
export async function countersFor(access: string, since = 0) {
	const all = await cachedMenuCounters(since);
	return Object.fromEntries(Object.entries(all).filter(([href]) => canSee(access, href)));
}
