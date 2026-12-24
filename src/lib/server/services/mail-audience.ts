import { ageOn, type Title } from '#lib/domain/members';
import {
	asksAboutPeople,
	describeCriteria,
	isEmptyCriteria,
	matchesCriteria,
	parseCriteria,
	predefinedAudiences,
	type AudienceCriteria,
	type PersonFacts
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
	const [people, members] = await Promise.all([
		db().person.findMany({
			where: { active: true },
			include: { titles: true, orders: true, payer: true }
		}),
		db().mailGroupMember.findMany({ select: { groupId: true, personId: true } })
	]);
	const groups = new Map<number, number[]>();
	for (const m of members)
		(groups.get(m.personId) ?? groups.set(m.personId, []).get(m.personId)!).push(m.groupId);
	const date = today();
	return people.map((p) => ({
		structure: p.kind === 'ORGANISATION',
		benefactor: p.benefactor,
		titles: p.titles as Title[],
		orders: p.orders.map((o) => ({ year: o.year, productName: o.productName })),
		groupIds: groups.get(p.id) ?? [],
		email: addressOf(p),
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

async function userAddresses(kind: 'all' | 'admin') {
	const users = await db().user.findMany({ where: { active: true } });
	return users
		.filter(
			(u) =>
				kind === 'all' || (u.access === null ? u.role === 'ADMIN' : isAdmin({ access: u.access }))
		)
		.map((u) => ({
			email: normalizeEmail(u.email),
			person: {
				id: null,
				name: u.name,
				firstName: u.name.split(/\s+/)[0] ?? '',
				lastName: u.name.split(/\s+/).slice(1).join(' '),
				adult: true
			} as AddressPerson
		}));
}

/** The addresses of one or several audiences, one entry per address with the people it stands for */
export async function resolveAudiences(ids: number[]): Promise<Resolved> {
	const audiences = await db().mailAudience.findMany({ where: { id: { in: ids } } });
	const [facts, rules] = await Promise.all([loadFacts(), validityRules()]);
	const date = today();
	const found = new Map<string, ResolvedAddress>();
	const noAddress = new Set<number>();
	const add = (email: string, person: AddressPerson, audience: string) => {
		const entry = found.get(email) ?? { email, people: [], audiences: [] };
		if (!entry.people.some((p) => p.id !== null && p.id === person.id) || person.id === null) {
			if (!entry.people.some((p) => p.id === person.id && p.name === person.name))
				entry.people.push(person);
		}
		if (!entry.audiences.includes(audience)) entry.audiences.push(audience);
		found.set(email, entry);
	};
	for (const audience of audiences) {
		const c = parseCriteria(audience.criteria);
		const onlyUsers = Boolean(c.users) && !asksAboutPeople(c) && !c.groups.length;
		if (!onlyUsers) {
			const peopleCriteria = { ...c };
			for (const f of facts) {
				const wants = isEmptyCriteria(c) || asksAboutPeople(c) || c.groups.length;
				if (!wants) continue;
				if (!matchesCriteria(f, peopleCriteria, { date, rules })) continue;
				if (!f.email) noAddress.add(f.person.id!);
				else add(f.email, f.person, audience.name);
			}
		}
		if (c.users) {
			for (const u of await userAddresses(c.users)) add(u.email, u.person, audience.name);
		}
	}
	return {
		addresses: [...found.values()].sort((a, b) => a.email.localeCompare(b.email)),
		withoutAddress: noAddress.size
	};
}

export async function syncPredefined() {
	const years = new Set(await availableYears());
	const thisYear = Number(today().slice(0, 4));
	for (const y of [thisYear, thisYear - 1, thisYear - 2]) years.add(y);
	const wanted = predefinedAudiences([...years].sort((a, b) => b - a));
	const existing = new Set(
		(await db().mailAudience.findMany({ select: { name: true } })).map((a) => a.name)
	);
	for (const item of wanted) {
		if (existing.has(item.name)) continue;
		await db().mailAudience.create({
			data: { name: item.name, criteria: JSON.stringify(item.criteria), predefined: true }
		});
	}
}

export async function listAudiences() {
	await syncPredefined();
	const [audiences, groups] = await Promise.all([
		db().mailAudience.findMany({ orderBy: [{ predefined: 'desc' }, { name: 'asc' }] }),
		db().mailGroup.findMany()
	]);
	const names = Object.fromEntries(groups.map((g) => [g.id, g.name]));
	// One reading of the register serves every count
	const [facts, rules] = await Promise.all([loadFacts(), validityRules()]);
	const date = today();
	const users = { all: await userAddresses('all'), admin: await userAddresses('admin') };
	return audiences.map((a) => {
		const c = parseCriteria(a.criteria);
		const emails = new Set<string>();
		const onlyUsers = Boolean(c.users) && !asksAboutPeople(c) && !c.groups.length;
		if (!onlyUsers) {
			for (const f of facts)
				if (f.email && matchesCriteria(f, c, { date, rules })) emails.add(f.email);
		}
		if (c.users) for (const u of users[c.users]) emails.add(u.email);
		return { ...a, criteria: c, summary: describeCriteria(c, names), count: emails.size };
	});
}

export async function getAudience(id: number) {
	const audience = await db().mailAudience.findUnique({ where: { id } });
	if (!audience) throw new BusinessError('Cette audience n’existe pas.');
	return { ...audience, criteria: parseCriteria(audience.criteria) };
}

export async function saveAudience(name: string, criteria: AudienceCriteria, id?: number) {
	if (!name.trim()) throw new BusinessError('Donnez un nom à l’audience.');
	const duplicate = await db().mailAudience.findFirst({
		where: { name: name.trim(), NOT: id ? { id } : undefined }
	});
	if (duplicate) throw new BusinessError('Une audience porte déjà ce nom.');
	const data = { name: name.trim(), criteria: JSON.stringify(criteria) };
	if (id) {
		const current = await getAudience(id);
		if (current.predefined)
			throw new BusinessError(
				'Une audience prédéfinie ne se modifie pas : dupliquez-la sous un autre nom.'
			);
		return db().mailAudience.update({ where: { id }, data });
	}
	return db().mailAudience.create({ data });
}

export async function deleteAudience(id: number) {
	const audience = await getAudience(id);
	if (audience.predefined) throw new BusinessError('Une audience prédéfinie ne se supprime pas.');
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
