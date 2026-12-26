import { ageOn } from '#lib/domain/members';
import {
	currentYears,
	describeCriteria,
	distinctTypes,
	matchesCriteria,
	onlyUsers,
	parseCriteria,
	type Criterion,
	type PersonFacts,
	type TypesByCategory
} from '#lib/domain/mail-audience';
import { normalizeEmail } from '#lib/domain/mail-address';
import { today } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { isAdmin } from '#lib/domain/permissions';
import { addressOf, availableYears, displayName, validityRules } from './members';

export interface AddressPerson {
	id: number | null;
	name: string;
	firstName: string;
	lastName: string;
	adult: boolean | undefined;
}

export interface ResolvedAddress {
	email: string;
	people: AddressPerson[];
	audiences: string[];
}

export interface Resolved {
	addresses: ResolvedAddress[];
	withoutAddress: number;
}

type Facts = PersonFacts & { person: AddressPerson; email: string };

async function loadFacts(): Promise<Facts[]> {
	const [people, members, accounts] = await Promise.all([
		db().person.findMany({
			where: { active: true },
			include: { titles: true, orders: true, payer: true }
		}),
		db().mailGroupMember.findMany({ select: { groupId: true, personId: true } }),
		userAddresses()
	]);
	const accountOf = new Map(accounts.map((a) => [a.email, a.admin ? 'admin' : 'user'] as const));
	const groups = new Map<number, number[]>();
	for (const m of members)
		(groups.get(m.personId) ?? groups.set(m.personId, []).get(m.personId)!).push(m.groupId);
	const date = today();
	return people.map((p) => ({
		structure: p.kind === 'ORGANISATION',
		benefactor: p.benefactor,
		titles: p.titles.map((t) => ({
			year: t.year,
			nature: t.nature,
			category: t.category,
			name: t.sourceTitle || t.sourceType
		})),
		orders: p.orders.map((o) => ({
			year: o.year,
			productName: o.productName,
			productType: o.productType
		})),
		groupIds: groups.get(p.id) ?? [],
		email: addressOf(p),
		user: accountOf.get(normalizeEmail(addressOf(p))) ?? '',
		person: {
			id: p.id,
			name: displayName(p),
			firstName: p.firstName,
			lastName: p.lastName || p.organisationName,
			adult:
				p.kind === 'ORGANISATION'
					? undefined
					: ageOn(p.birthDate, date) === undefined
						? undefined
						: ageOn(p.birthDate, date)! >= 18
		}
	}));
}

async function userAddresses() {
	const users = await db().user.findMany({ where: { active: true } });
	return users.map((u) => ({
		email: normalizeEmail(u.email),
		admin: u.access === null ? u.role === 'ADMIN' : isAdmin({ access: u.access }),
		person: {
			id: null,
			name: u.name,
			firstName: u.name.split(/\s+/)[0] ?? '',
			lastName: u.name.split(/\s+/).slice(1).join(' '),
			adult: true
		} as AddressPerson
	}));
}

const titleNames = (rows: { sourceTitle: string; sourceType: string }[]) =>
	distinctTypes(rows.map((r) => r.sourceTitle || r.sourceType));

/** The types of membership behind the categories that audiences named up to 0.1.41 */
async function formerTypes(): Promise<TypesByCategory> {
	const rows = await db().subscription.findMany({
		where: { nature: 'MEMBERSHIP' },
		distinct: ['category', 'sourceTitle', 'sourceType'],
		select: { category: true, sourceTitle: true, sourceType: true }
	});
	return {
		ANNUAL: titleNames(rows.filter((r) => r.category === 'ANNUAL')),
		SEASONAL: titleNames(rows.filter((r) => r.category === 'SEASONAL'))
	};
}

/** What the form offers: the types, years and groups the association really has */
export async function audienceChoices() {
	const [titles, products, years, groups, rules] = await Promise.all([
		db().subscription.findMany({
			where: { nature: { in: ['MEMBERSHIP', 'LICENCE'] } },
			distinct: ['nature', 'sourceTitle', 'sourceType'],
			select: { nature: true, sourceTitle: true, sourceType: true }
		}),
		db().personOrder.findMany({ distinct: ['productType'], select: { productType: true } }),
		availableYears(),
		db().mailGroup.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
		validityRules()
	]);
	return {
		membershipTypes: titleNames(titles.filter((t) => t.nature === 'MEMBERSHIP')),
		licenceTypes: titleNames(titles.filter((t) => t.nature === 'LICENCE')),
		productTypes: products
			.map((p) => p.productType)
			.filter(Boolean)
			.sort((a, b) => a.localeCompare(b, 'fr')),
		years,
		current: currentYears(today(), rules),
		groups
	};
}
export type AudienceChoices = Awaited<ReturnType<typeof audienceChoices>>;

/** Everything the criteria are checked against, read once for any number of audiences */
async function audienceReader() {
	const [facts, users, rules, former] = await Promise.all([
		loadFacts(),
		userAddresses(),
		validityRules(),
		formerTypes()
	]);
	const date = today();
	return {
		current: currentYears(date, rules),
		parse: (json: string) => parseCriteria(json, former),
		/** The people designated, those without an address included */
		select(criteria: Criterion[] | null): { email: string; person: AddressPerson }[] {
			if (!criteria) return [];
			if (onlyUsers(criteria)) {
				const admin = criteria.some((c) => c.kind === 'user' && c.users === 'admin');
				return users.filter((u) => u.admin || !admin);
			}
			return facts.filter((f) => matchesCriteria(f, criteria, { date, rules }));
		}
	};
}

/** The addresses of one or several audiences, one entry per address with the people it stands for */
export async function resolveAudiences(ids: number[]): Promise<Resolved> {
	const [audiences, reader] = await Promise.all([
		db().mailAudience.findMany({ where: { id: { in: ids } } }),
		audienceReader()
	]);
	const found = new Map<string, ResolvedAddress>();
	const noAddress = new Set<number>();
	for (const audience of audiences) {
		for (const { email, person } of reader.select(reader.parse(audience.criteria))) {
			if (!email) {
				noAddress.add(person.id!);
				continue;
			}
			const entry = found.get(email) ?? { email, people: [], audiences: [] };
			const known = entry.people.some((p) =>
				person.id === null ? p.id === null && p.name === person.name : p.id === person.id
			);
			if (!known) entry.people.push(person);
			if (!entry.audiences.includes(audience.name)) entry.audiences.push(audience.name);
			found.set(email, entry);
		}
	}
	return {
		addresses: [...found.values()].sort((a, b) => a.email.localeCompare(b.email)),
		withoutAddress: noAddress.size
	};
}

const countSelected = (selected: { email: string }[]) => ({
	addresses: new Set(selected.map((s) => s.email).filter(Boolean)).size,
	withoutAddress: selected.filter((s) => !s.email).length
});

/** How many addresses criteria not saved yet designate */
export async function countCriteria(criteria: Criterion[]) {
	return countSelected((await audienceReader()).select(criteria));
}

export async function listAudiences() {
	const [audiences, groups, reader] = await Promise.all([
		db().mailAudience.findMany({ orderBy: { name: 'asc' } }),
		db().mailGroup.findMany(),
		audienceReader()
	]);
	const names = Object.fromEntries(groups.map((g) => [g.id, g.name]));
	return audiences.map((a) => {
		const criteria = reader.parse(a.criteria);
		return {
			...a,
			criteria,
			summary: describeCriteria(criteria, reader.current, names),
			count: countSelected(reader.select(criteria)).addresses
		};
	});
}

export async function getAudience(id: number) {
	const audience = await db().mailAudience.findUnique({ where: { id } });
	if (!audience) throw new BusinessError('Cette audience n’existe pas.');
	return { ...audience, criteria: parseCriteria(audience.criteria, await formerTypes()) };
}

export async function saveAudience(name: string, criteria: Criterion[], id?: number) {
	if (!name.trim()) throw new BusinessError('Donnez un nom à l’audience.');
	const duplicate = await db().mailAudience.findFirst({
		where: { name: name.trim(), NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Une audience porte déjà ce nom.');
	const data = { name: name.trim(), criteria: JSON.stringify(criteria) };
	// The width of the column on MariaDB
	if (data.criteria.length > 4000)
		throw new BusinessError('Cette règle est trop longue : retirez des critères ou des valeurs.');
	if (!id) return db().mailAudience.create({ data });
	await getAudience(id);
	return db().mailAudience.update({ where: { id }, data });
}

export async function deleteAudience(id: number) {
	await getAudience(id);
	await db().mailAudience.delete({ where: { id } });
}

export const listGroups = () =>
	db().mailGroup.findMany({
		orderBy: { name: 'asc' },
		include: {
			members: {
				include: {
					person: {
						select: {
							id: true,
							firstName: true,
							lastName: true,
							organisationName: true,
							kind: true,
							email: true
						}
					}
				}
			}
		}
	});

export async function saveGroup(name: string, id?: number) {
	if (!name.trim()) throw new BusinessError('Donnez un nom au groupe.');
	if (
		await db().mailGroup.findFirst({ where: { name: name.trim(), NOT: id ? { id } : undefined } })
	) {
		throw new BusinessError('Un groupe porte déjà ce nom.');
	}
	return id
		? db().mailGroup.update({ where: { id }, data: { name: name.trim() } })
		: db().mailGroup.create({ data: { name: name.trim() } });
}

export async function deleteGroup(id: number) {
	await db().mailGroup.delete({ where: { id } });
}

export async function addToGroup(groupId: number, personIds: number[]) {
	for (const personId of new Set(personIds)) {
		await db().mailGroupMember.upsert({
			where: { groupId_personId: { groupId, personId } },
			update: {},
			create: { groupId, personId }
		});
	}
}

export async function removeFromGroup(groupId: number, personId: number) {
	await db().mailGroupMember.deleteMany({ where: { groupId, personId } });
}
