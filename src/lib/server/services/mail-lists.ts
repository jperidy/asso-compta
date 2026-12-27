import { normalizeEmail, parseAddresses } from '#lib/domain/mail-address';
import { matchesText } from '#lib/domain/search';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';
import { ensureAddress } from './mail-address';
import { countLists } from './mail-audience';
import { addressOf, displayName } from './members';

const memberInclude = {
	person: { include: { payer: { select: { email: true } } } },
	contact: { select: { id: true, name: true, email: true } }
} as const;

/** « p12 » is a person of the register, « c5 » an invoicing record */
export interface ListEntry {
	key: string;
	name: string;
	email: string;
}

export async function listMailingLists() {
	const lists = await db().mailGroup.findMany({
		orderBy: { name: 'asc' },
		include: { _count: { select: { members: true } } }
	});
	const counts = await countLists(lists.map((l) => l.id));
	return lists.map((l) => ({
		id: l.id,
		name: l.name,
		members: l._count.members,
		addresses: counts.get(l.id)?.addresses ?? 0
	}));
}

export async function getMailingList(id: number) {
	const list = await db().mailGroup.findUnique({
		where: { id },
		include: { members: { include: memberInclude } }
	});
	if (!list) throw new BusinessError('Cette liste n’existe pas.');
	return {
		id: list.id,
		name: list.name,
		members: list.members
			.map((m) => ({
				id: m.id,
				personId: m.personId,
				contactId: m.contactId,
				name: m.person ? displayName(m.person) : (m.contact?.name ?? m.name),
				email: m.person ? addressOf(m.person) : (m.contact?.email ?? m.email ?? '')
			}))
			.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'fr'))
	};
}

async function freeName(name: string, id?: number) {
	const wanted = name.trim();
	if (!wanted) throw new BusinessError('Donnez un nom à la liste.', 'name');
	if (await db().mailGroup.findFirst({ where: { name: wanted, NOT: id ? { id } : undefined } }))
		throw new BusinessError('Une liste porte déjà ce nom.', 'name');
	return wanted;
}

/** Whom to put in a list: contacts picked by their key, and addresses typed or pasted */
export interface MembersInput {
	keys: string[];
	addresses: string;
}

function readMembers({ keys, addresses }: MembersInput) {
	const typed = parseAddresses(addresses);
	if (typed.invalid.length) {
		throw new BusinessError(
			`Adresse illisible : ${typed.invalid.slice(0, 3).join(', ')}. Une adresse par ligne, par exemple prenom@exemple.fr.`,
			'addresses'
		);
	}
	const ids = (prefix: string) => [
		...new Set(
			keys
				.filter((key) => new RegExp(`^${prefix}\\d+$`).test(key))
				.map((key) => Number(key.slice(1)))
		)
	];
	return { personIds: ids('p'), contactIds: ids('c'), typed: typed.addresses };
}

/** Puts people in a list and tells how many are new there */
async function insert(tx: Tx, groupId: number, input: ReturnType<typeof readMembers>) {
	const personIds = new Set(input.personIds);
	const contactIds = new Set(input.contactIds);
	const plain: { email: string; name: string }[] = [];
	for (const { email, name } of input.typed) {
		// The address of one known person follows their record from now on; a shared one stays as typed
		const [people, contacts] = await Promise.all([
			tx.person.findMany({ where: { email, active: true }, select: { id: true }, take: 2 }),
			tx.contact.findMany({
				where: { email, persons: { none: {} } },
				select: { id: true },
				take: 2
			})
		]);
		if (people.length === 1) personIds.add(people[0]!.id);
		else if (!people.length && contacts.length === 1) contactIds.add(contacts[0]!.id);
		else plain.push({ email, name });
	}
	const present = await tx.mailGroupMember.findMany({ where: { groupId } });
	const missing = [
		...[...personIds]
			.filter((personId) => !present.some((m) => m.personId === personId))
			.map((personId) => ({ groupId, personId })),
		...[...contactIds]
			.filter((contactId) => !present.some((m) => m.contactId === contactId))
			.map((contactId) => ({ groupId, contactId })),
		...plain
			.filter(({ email }) => !present.some((m) => m.email === email))
			.map((entry) => ({ groupId, ...entry }))
	];
	for (const { email } of plain) await ensureAddress(email, tx);
	for (const data of missing) await tx.mailGroupMember.create({ data });
	return missing.length;
}

export async function createMailingList(name: string, members: MembersInput) {
	const wanted = await freeName(name);
	const input = readMembers(members);
	return db().$transaction(async (tx) => {
		const list = await tx.mailGroup.create({ data: { name: wanted } });
		const added = await insert(tx, list.id, input);
		await recordActivity(tx, {
			action: 'Liste de diffusion créée',
			entityType: 'MailGroup',
			entityId: list.id,
			detail: wanted
		});
		return { id: list.id, added };
	});
}

export async function addToMailingList(id: number, members: MembersInput) {
	await getMailingList(id);
	const input = readMembers(members);
	if (!input.personIds.length && !input.contactIds.length && !input.typed.length)
		throw new BusinessError('Choisissez au moins une personne, ou saisissez une adresse.');
	return db().$transaction((tx) => insert(tx, id, input));
}

export async function removeFromMailingList(id: number, memberId: number) {
	await db().mailGroupMember.deleteMany({ where: { id: memberId, groupId: id } });
}

export async function renameMailingList(id: number, name: string) {
	await getMailingList(id);
	await db().mailGroup.update({ where: { id }, data: { name: await freeName(name, id) } });
}

export async function deleteMailingList(id: number) {
	const list = await getMailingList(id);
	await db().$transaction(async (tx) => {
		await tx.mailGroup.delete({ where: { id } });
		await recordActivity(tx, {
			action: 'Liste de diffusion supprimée',
			entityType: 'MailGroup',
			entityId: id,
			detail: list.name
		});
	});
}

/** The contacts a list can take, whatever part of the directory they come from */
export async function findContacts(query: string, limit = 12): Promise<ListEntry[]> {
	if (query.trim().length < 2) return [];
	const [people, contacts] = await Promise.all([
		db().person.findMany({
			where: { active: true },
			include: { payer: { select: { email: true } } },
			orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
		}),
		db().contact.findMany({
			where: { persons: { none: {} }, email: { not: '' } },
			orderBy: { name: 'asc' }
		})
	]);
	const entries = [
		...people.map((p) => ({
			key: `p${p.id}`,
			name: displayName(p),
			email: normalizeEmail(addressOf(p))
		})),
		...contacts.map((c) => ({ key: `c${c.id}`, name: c.name, email: normalizeEmail(c.email) }))
	];
	return entries.filter((e) => matchesText(query, e.name, e.email)).slice(0, limit);
}

export const listsOfContact = (contactId: number) =>
	db().mailGroup.findMany({
		where: { members: { some: { contactId } } },
		select: { id: true, name: true },
		orderBy: { name: 'asc' }
	});
