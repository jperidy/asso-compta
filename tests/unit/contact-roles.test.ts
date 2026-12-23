import { describe, expect, it } from 'vitest';
import { contactRoles, fundersFirst, type RoleFacts } from '#lib/domain/contact-roles';

const none: RoleFacts = {
	kind: 'SUPPLIER',
	purchases: 0,
	sales: 0,
	memberships: 0,
	fundingAgreements: 0,
	funders: 0,
	loans: 0
};

describe('roles of a contact', () => {
	it('starts from the kind chosen on the sheet', () => {
		expect(contactRoles(none)).toEqual(['Fournisseur']);
		expect(contactRoles({ ...none, kind: 'CLIENT' })).toEqual(['Client']);
		expect(contactRoles({ ...none, kind: 'BOTH' })).toEqual(['Fournisseur', 'Client']);
	});

	it('adds up what is recorded about the contact', () => {
		expect(
			contactRoles({ ...none, kind: 'CLIENT', memberships: 2, fundingAgreements: 1, loans: 1 })
		).toEqual(['Client', 'Adhérent', 'Financeur', 'Prêteur']);
	});

	it('is a supplier as soon as an expense was entered for it, whatever its kind', () => {
		expect(contactRoles({ ...none, kind: 'CLIENT', purchases: 1 })).toEqual([
			'Fournisseur',
			'Client'
		]);
	});
});

describe('fundersFirst', () => {
	it('puts the known funders first, marked, and keeps the order inside each group', () => {
		const contacts = [
			{ id: 1, name: 'Alpha' },
			{ id: 2, name: 'Bravo' },
			{ id: 3, name: 'Charlie' }
		];
		expect(fundersFirst(contacts, new Set([3]))).toEqual([
			{ id: 3, name: 'Charlie · financeur' },
			{ id: 1, name: 'Alpha' },
			{ id: 2, name: 'Bravo' }
		]);
		expect(fundersFirst(contacts, new Set())).toEqual(contacts);
	});
});
