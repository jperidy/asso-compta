export interface RoleFacts {
	kind: 'SUPPLIER' | 'CLIENT' | 'BOTH';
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
	if (facts.kind !== 'CLIENT' || facts.purchases) roles.push('Fournisseur');
	if (facts.kind !== 'SUPPLIER' || facts.sales) roles.push('Client');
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
