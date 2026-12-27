import { ageOn } from '#lib/domain/members';
import {
	currentYears,
	describeCriteria,
	distinctTypes,
	matchesCriteria,
	onlyUsers,
	parseCriteria,
	reachesLists,
	type Criterion,
	type PersonFacts,
	type TypesByCategory
} from '#lib/domain/mail-audience';
import { today } from '#lib/domain/dates';
import { normalizeEmail } from '#lib/domain/mail-address';
import { db } from '../db';
import { BusinessError } from '../errors';
import {
	activeAccounts,
	addressOf,
	availableYears,
	displayName,
	factsReader,
	personInclude,
	validityRules
} from './members';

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
	const [people, accounts] = await Promise.all([
		db().person.findMany({ where: { active: true }, include: personInclude }),
		activeAccounts()
	]);
	const factsOf = factsReader(accounts);
	const date = today();
	return people.map((p) => {
		const age = p.kind === 'ORGANISATION' ? undefined : ageOn(p.birthDate, date);
		return {
			...factsOf(p),
			email: addressOf(p),
			person: {
				id: p.id,
				name: displayName(p),
				firstName: p.firstName,
				lastName: p.lastName || p.organisationName,
				adult: age === undefined ? undefined : age >= 18
			}
		};
	});
}

/** The members of the mailing lists who are not in the register: invoicing records and plain addresses */
async function outsiders(): Promise<Facts[]> {
	const members = await db().mailGroupMember.findMany({
		where: { personId: null },
		include: { contact: { select: { name: true, email: true } } }
	});
	return members.map((m) => {
		const email = normalizeEmail(m.contact?.email ?? m.email ?? '');
		return {
			structure: false,
			benefactor: false,
			titles: [],
			orders: [],
			groupIds: [m.groupId],
			user: '',
			email,
			person: {
				id: null,
				name: m.contact?.name || m.name || email,
				firstName: '',
				lastName: '',
				adult: undefined
			}
		};
	});
}

async function userAddresses() {
	return (await activeAccounts()).map(({ email, admin, name }) => ({
		email,
		admin,
		person: {
			id: null,
			name,
			firstName: name.split(/\s+/)[0] ?? '',
			lastName: name.split(/\s+/).slice(1).join(' '),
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
export async function audienceChoices(date = today()) {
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
		current: currentYears(date, rules),
		groups
	};
}
export type AudienceChoices = Awaited<ReturnType<typeof audienceChoices>>;

/** Everything the criteria are checked against, read once for any number of audiences */
async function audienceReader() {
	const [facts, outside, users, rules, former] = await Promise.all([
		loadFacts(),
		outsiders(),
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
			const reached = reachesLists(criteria) ? [...facts, ...outside] : facts;
			return reached.filter((f) => matchesCriteria(f, criteria, { date, rules }));
		}
	};
}

const listRule = (id: number): Criterion[] => [{ kind: 'group', has: true, groups: [id] }];

/** The addresses of audiences and mailing lists, one entry per address with the people it stands for */
export async function resolveAudiences(ids: number[], listIds: number[] = []): Promise<Resolved> {
	const [audiences, lists, reader] = await Promise.all([
		db().mailAudience.findMany({ where: { id: { in: ids } } }),
		db().mailGroup.findMany({ where: { id: { in: listIds } } }),
		audienceReader()
	]);
	const sources = [
		...audiences.map((a) => ({ name: a.name, criteria: reader.parse(a.criteria) })),
		...lists.map((l) => ({ name: l.name, criteria: listRule(l.id) }))
	];
	const found = new Map<string, ResolvedAddress>();
	const noAddress = new Set<number | string>();
	for (const source of sources) {
		for (const { email, person } of reader.select(source.criteria)) {
			if (!email) {
				noAddress.add(person.id ?? person.name);
				continue;
			}
			const entry = found.get(email) ?? { email, people: [], audiences: [] };
			const known = entry.people.some((p) =>
				person.id === null ? p.id === null && p.name === person.name : p.id === person.id
			);
			if (!known) entry.people.push(person);
			if (!entry.audiences.includes(source.name)) entry.audiences.push(source.name);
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

/** How many addresses each mailing list reaches */
export async function countLists(ids: number[]) {
	const reader = await audienceReader();
	return new Map(ids.map((id) => [id, countSelected(reader.select(listRule(id)))]));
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
