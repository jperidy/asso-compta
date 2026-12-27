type Kind = 'SUPPLIER' | 'CLIENT' | 'BOTH';

/** What a contact is offered for: the expenses, the quotes and invoices */
export interface Uses {
	supplier: boolean;
	client: boolean;
}

/** Offered nowhere, a contact keeps its former kind and what is recorded about it */
export const kindFrom = ({ supplier, client }: Uses, before: Kind = 'CLIENT') => ({
	kind: (supplier && client ? 'BOTH' : supplier ? 'SUPPLIER' : client ? 'CLIENT' : before) as Kind,
	active: supplier || client
});

export const usesOf = (contact?: { kind: string; active: boolean } | null): Uses => ({
	supplier: Boolean(contact?.active) && contact!.kind !== 'CLIENT',
	client: Boolean(contact?.active) && contact!.kind !== 'SUPPLIER'
});

/** The lists a contact is offered in, in words */
export function offeredIn(contact: { kind: string; active: boolean }) {
	const { supplier, client } = usesOf(contact);
	return (
		[supplier && 'les dépenses', client && 'les devis et factures'].filter(Boolean).join(' et ') ||
		'aucune liste'
	);
}

export interface RoleFacts {
	kind: Kind;
	/** Not offered any more: only what is recorded counts */
	active?: boolean;
	purchases: number;
	sales: number;
	memberships: number;
	/** Agreements where the money comes to the association */
	fundingAgreements: number;
	funders: number;
	loans: number;
}

/**
 * What a contact is for the association, read from what is recorded about it: roles add up, so the same
 * organisation can be a supplier, a funder and a lender without being entered three times
 */
export function contactRoles(facts: RoleFacts) {
	const roles: string[] = [];
	const uses = usesOf({ kind: facts.kind, active: facts.active ?? true });
	if (uses.supplier || facts.purchases) roles.push('Fournisseur');
	if (uses.client || facts.sales) roles.push('Client');
	if (facts.memberships) roles.push('Adhérent');
	if (facts.funders || facts.fundingAgreements) roles.push('Financeur');
	if (facts.loans) roles.push('Prêteur');
	return roles;
}

/** For choosing a funder: the organisations already known as funders first, marked, then the others */
export function fundersFirst<Contact extends { id: number; name: string }>(
	contacts: Contact[],
	funderIds: Set<number>
) {
	const known = contacts.filter((contact) => funderIds.has(contact.id));
	const others = contacts.filter((contact) => !funderIds.has(contact.id));
	return [
		...known.map((contact) => ({ id: contact.id, name: `${contact.name} · financeur` })),
		...others.map((contact) => ({ id: contact.id, name: contact.name }))
	];
}
