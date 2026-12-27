import { db } from '../db';
import { countOpen } from './bank';
import { cashTodoCount } from './cash';
import { countOpenReports, upcomingOperations } from './inventory';
import { groupOperations } from '#lib/domain/inventory';
import { isEnabled } from '#lib/domain/modules';
import { canSee, parseAccess } from '#lib/domain/permissions';
import { disabledModules } from '../organization';
import { actionCounters } from './actions';
import type { Reader } from './team';

/** What waits for someone behind each entry of the menu, by the link it points to */
export async function menuCounters() {
	const [toPay, toCollect, cash, bank, equipment, reports] = await Promise.all([
		db().purchase.count({ where: { paymentDate: null, cancelledAt: null } }),
		db().salesDocument.count({
			where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' }
		}),
		cashTodoCount(),
		countOpen(),
		upcomingOperations(),
		countOpenReports()
	]);
	return {
		'/depenses': toPay,
		'/ventes?type=factures': toCollect,
		'/caisse': cash,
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
	own.clear();
};

/** Whether the person only has the team application: what waits in the others is none of their business */
export const teamOnly = (access: string) =>
	!Object.keys(parseAccess(access)).some((id) => id !== 'equipe' && id !== 'actions');

const own = new Map<number, { at: number; value: Record<string, number> }>();

/** Kept a few seconds like the others; the menu does without them rather than fail with them */
async function ownCounters(user: Reader, since: number) {
	const kept = own.get(user.id);
	if (kept && kept.at > since && Date.now() - kept.at < freshFor) return kept.value;
	try {
		const value = await actionCounters(user);
		own.set(user.id, { at: Date.now(), value });
		return value;
	} catch (error) {
		console.error('The counters of the actions could not be read', error);
		return {};
	}
}

/** The counters of the entries a person may open, and what waits for that person in particular */
export async function countersFor(user: Reader, since = 0): Promise<Record<string, number>> {
	const { access } = user;
	const all = teamOnly(access) ? {} : await cachedMenuCounters(since);
	const follows = canSee(access, '/actions') && isEnabled('/actions', await disabledModules());
	return {
		...Object.fromEntries(Object.entries(all).filter(([href]) => canSee(access, href))),
		...(follows && (await ownCounters(user, since)))
	};
}
