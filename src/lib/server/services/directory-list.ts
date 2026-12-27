import { contactRoles } from '#lib/domain/contact-roles';
import { inView, directoryViews, type DirectoryView } from '#lib/domain/directory';
import { normalizeEmail } from '#lib/domain/mail-address';
import { matchesCriteria, type PersonFacts } from '#lib/domain/mail-audience';
import { standings } from '#lib/domain/members';
import { matchesText } from '#lib/domain/search';
import { db } from '../db';
import type { Contact } from '../generated/prisma/client';
import { displayName, peopleRows, type PeopleFilter } from './members';

/** The parts of the directory a person may see: the register, the invoicing records */
export interface DirectoryScope {
	people: boolean;
	partners: boolean;
}

export interface DirectoryFilter extends Omit<PeopleFilter, 'quick'> {
	view: DirectoryView | null;
}

/** What is recorded about each invoicing record, to read its roles */
async function rolesReader() {
	const [purchases, sales, memberships, agreements, funders, loans] = await Promise.all([
		db().purchase.findMany({ distinct: ['contactId'], select: { contactId: true } }),
		db().salesDocument.findMany({ distinct: ['contactId'], select: { contactId: true } }),
		db().membership.findMany({ distinct: ['contactId'], select: { contactId: true } }),
		db().agreement.findMany({
			where: { incoming: true, cancelledAt: null },
			distinct: ['contactId'],
			select: { contactId: true }
		}),
		db().funder.findMany({ distinct: ['contactId'], select: { contactId: true } }),
		db().loan.findMany({ distinct: ['contactId'], select: { contactId: true } })
	]);
	const has = (rows: { contactId: number | null }[]) => {
		const ids = new Set(rows.map((r) => r.contactId));
		return (id: number) => (ids.has(id) ? 1 : 0);
	};
	const facts = {
		purchases: has(purchases),
		sales: has(sales),
		memberships: has(memberships),
		fundingAgreements: has(agreements),
		funders: has(funders),
		loans: has(loans)
	};
	return (contact: Pick<Contact, 'id' | 'kind' | 'active'>) =>
		contactRoles({
			kind: contact.kind,
			active: contact.active,
			purchases: facts.purchases(contact.id),
			sales: facts.sales(contact.id),
			memberships: facts.memberships(contact.id),
			fundingAgreements: facts.fundingAgreements(contact.id),
			funders: facts.funders(contact.id),
			loans: facts.loans(contact.id)
		});
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

/** Every contact on one line, the invoicing record of a person under their name */
export async function listDirectory(filter: DirectoryFilter, scope: DirectoryScope) {
	const [{ rows: people, rules }, contacts, rolesOf, lists] = await Promise.all([
		scope.people ? peopleRows({ ...filter, q: '' }) : Promise.resolve({ rows: [], rules: null }),
		scope.partners && !filter.household
			? db().contact.findMany({ include: { persons: { select: { id: true, active: true } } } })
			: Promise.resolve([]),
		scope.partners ? rolesReader() : null,
		db().mailGroupMember.findMany({ where: { contactId: { not: null } } })
	]);
	const contactOf = new Map(contacts.map((c) => [c.id, c]));
	const none = rules && standings([], filter.date, rules);

	const all = [
		...people.map((r) => {
			const p = r.person;
			const contact = p.contactId ? contactOf.get(p.contactId) : undefined;
			const roles = (contact && rolesOf?.(contact)) ?? [];
			return {
				key: `p${p.id}`,
				href: `/adherents/${p.id}`,
				name: displayName(p),
				sort: p.lastName ? `${p.lastName} ${p.firstName}` : displayName(p),
				roles: roles.filter((role) => role !== 'Adhérent'),
				structure: r.facts.structure,
				benefactor: p.benefactor,
				member: { membership: r.membership, licence: r.licence, types: r.membershipTypes },
				address: r.address,
				shared: !p.email && Boolean(r.address),
				mail: r.addressRow,
				phone: p.mobile || p.phone,
				city: p.city,
				search: [p.organisationName, p.lastName, p.firstName, p.email, contact?.name]
			};
		}),
		...contacts
			.filter((c) => !scope.people || !c.persons.some((p) => p.active))
			.filter((c) => {
				if (!rules) return true;
				const facts: PersonFacts = {
					structure: false,
					benefactor: false,
					titles: [],
					orders: [],
					groupIds: lists.filter((m) => m.contactId === c.id).map((m) => m.groupId),
					user: ''
				};
				// Nobody knows whether it is a person or an organisation: a question about it leaves it out
				if (filter.criteria.some((x) => x.kind === 'person')) return false;
				return matchesCriteria(facts, filter.criteria, { date: filter.date, rules });
			})
			.map((c) => ({
				key: `c${c.id}`,
				href: `/contacts/${c.id}`,
				name: c.name,
				sort: c.name,
				roles: rolesOf!(c),
				structure: false,
				benefactor: false,
				member: null,
				address: normalizeEmail(c.email),
				shared: false,
				mail: undefined,
				phone: c.phone,
				city: c.city,
				search: [c.name, c.attention, c.siret]
			}))
	]
		.filter((r) => matchesText(filter.q, ...r.search, r.address, r.phone, r.city))
		.sort((a, b) => collator.compare(a.sort, b.sort));

	const factsOf = (r: (typeof all)[number]) => ({
		membership: r.member?.membership.state ?? none?.membership.state ?? ('NONE' as const),
		licence: r.member?.licence.state ?? none?.licence.state ?? ('NONE' as const),
		benefactor: r.benefactor,
		roles: r.roles
	});
	const views = (Object.keys(directoryViews) as DirectoryView[]).map((id) => ({
		id,
		label: directoryViews[id],
		count: all.filter((r) => inView(id, factsOf(r))).length
	}));
	const { view } = filter;
	return {
		// The counters leave the view out, so that each still says what a click would show
		rows: view ? all.filter((r) => inView(view, factsOf(r))) : all,
		total: all.length,
		views
	};
}
