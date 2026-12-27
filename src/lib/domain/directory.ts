import type { StandingState } from './members';

/** The quick filters of the directory: one word for what people look for most */
export const directoryViews = {
	'a-jour': 'Adhérents à jour',
	expiree: 'Cotisation expirée',
	'sans-licence': 'À jour sans licence',
	bienfaiteurs: 'Bienfaiteurs',
	clients: 'Clients',
	fournisseurs: 'Fournisseurs',
	financeurs: 'Financeurs et prêteurs'
} as const;
export type DirectoryView = keyof typeof directoryViews;
export const isDirectoryView = (value: string | null): value is DirectoryView =>
	value !== null && Object.hasOwn(directoryViews, value);

export interface DirectoryFacts {
	membership: StandingState;
	licence: StandingState;
	benefactor: boolean;
	roles: string[];
}

const keeps: Record<DirectoryView, (facts: DirectoryFacts) => boolean> = {
	'a-jour': (f) => f.membership === 'CURRENT',
	expiree: (f) => f.membership === 'EXPIRED',
	'sans-licence': (f) => f.membership === 'CURRENT' && !['CURRENT', 'UPCOMING'].includes(f.licence),
	bienfaiteurs: (f) => f.benefactor,
	clients: (f) => f.roles.includes('Client'),
	fournisseurs: (f) => f.roles.includes('Fournisseur'),
	financeurs: (f) => f.roles.includes('Financeur') || f.roles.includes('Prêteur')
};
export const inView = (view: DirectoryView, facts: DirectoryFacts) => keeps[view](facts);

export interface TwinPerson {
	id: number;
	/** Every spelling is one: see `nameKey` */
	nameKey: string;
	/** Where they are written to, the address of who pays included */
	email: string;
}
export interface TwinContact {
	id: number;
	nameKey: string;
	email: string;
}

/**
 * The invoicing records that stand for someone already in the register. Same name and same address: the same
 * person, without a doubt. Same name only: someone has to say. A person gets one record at most.
 */
export function pairTwins(people: TwinPerson[], contacts: TwinContact[]) {
	const byName = new Map<string, TwinPerson[]>();
	for (const person of people) {
		if (!person.nameKey) continue;
		byName.set(person.nameKey, [...(byName.get(person.nameKey) ?? []), person]);
	}
	const taken = new Set<number>();
	const sure: { contactId: number; personId: number }[] = [];
	const left: TwinContact[] = [];
	for (const contact of contacts) {
		const named = byName.get(contact.nameKey) ?? [];
		const same = named.filter((p) => contact.email && p.email === contact.email);
		if (same.length === 1 && !taken.has(same[0]!.id)) {
			taken.add(same[0]!.id);
			sure.push({ contactId: contact.id, personId: same[0]!.id });
		} else if (named.length) left.push(contact);
	}
	const doubtful = left.flatMap((contact) => {
		const personIds = byName
			.get(contact.nameKey)!
			.filter((p) => !taken.has(p.id))
			.map((p) => p.id);
		return personIds.length ? [{ contactId: contact.id, personIds }] : [];
	});
	return { sure, doubtful };
}
