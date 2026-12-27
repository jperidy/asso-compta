import { nameKey } from '#lib/domain/contact-names';
import { kindFrom, type Uses } from '#lib/domain/contact-roles';
import { pairTwins } from '#lib/domain/directory';
import { normalizeEmail } from '#lib/domain/mail-address';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { Person } from '../generated/prisma/client';
import { recordActivity } from './activity';
import { addressOf, displayName } from './members';

type Coordinates = Pick<Person, 'email' | 'mobile' | 'phone' | 'address' | 'zipCode' | 'city'>;

const coordinates = (p: Coordinates) => ({
	email: p.email,
	phone: p.mobile || p.phone,
	address: p.address,
	zipCode: p.zipCode,
	city: p.city
});

/**
 * A person keeps one set of coordinates: their invoicing record follows the register. `known`: what the
 * register does not know is left as it is on the record.
 * The name never follows: the imports of sales find the client again by the name on the invoices.
 */
export async function syncBilling(
	tx: Tx,
	person: Coordinates & { contactId: number | null },
	{ known = false } = {}
) {
	if (!person.contactId) return;
	const values = Object.entries(coordinates(person)).filter(([, value]) => value || !known);
	await tx.contact.update({
		where: { id: person.contactId },
		data: Object.fromEntries(values)
	});
}

/** Joins an invoicing record and a person of the register: one contact from now on */
async function join(tx: Tx, personId: number, contactId: number) {
	const person = await tx.person.findUniqueOrThrow({ where: { id: personId } });
	if (person.contactId && person.contactId !== contactId)
		throw new BusinessError(`${displayName(person)} a déjà une fiche de facturation.`);
	if (await tx.person.findFirst({ where: { contactId, NOT: { id: personId } } }))
		throw new BusinessError('Cette fiche de facturation est déjà celle d’une autre personne.');
	const joined = await tx.person.update({ where: { id: personId }, data: { contactId } });
	await syncBilling(tx, joined, { known: true });
	// In the mailing lists too, one contact
	for (const member of await tx.mailGroupMember.findMany({ where: { contactId } })) {
		const already = await tx.mailGroupMember.findFirst({
			where: { groupId: member.groupId, personId }
		});
		if (already) await tx.mailGroupMember.delete({ where: { id: member.id } });
		else
			await tx.mailGroupMember.update({
				where: { id: member.id },
				data: { contactId: null, personId }
			});
	}
}

export async function findTwins(client: Tx | ReturnType<typeof db> = db()) {
	const [people, contacts] = await Promise.all([
		client.person.findMany({
			where: { active: true, contactId: null },
			include: { payer: { select: { email: true } } }
		}),
		client.contact.findMany({ where: { persons: { none: {} } } })
	]);
	return {
		people,
		contacts,
		...pairTwins(
			people.map((p) => ({
				id: p.id,
				nameKey: nameKey(displayName(p)),
				email: normalizeEmail(addressOf(p))
			})),
			contacts.map((c) => ({
				id: c.id,
				nameKey: nameKey(c.name),
				email: normalizeEmail(c.email)
			}))
		)
	};
}

/** Joins every record that is the same person without a doubt; tells how many */
export async function joinTwins() {
	return db().$transaction(
		async (tx) => {
			const { sure } = await findTwins(tx);
			for (const { personId, contactId } of sure) await join(tx, personId, contactId);
			if (sure.length)
				await recordActivity(tx, {
					action: 'Fiches en double réunies',
					entityType: 'Person',
					detail: `${sure.length} fiches`
				});
			return sure.length;
		},
		{ timeout: 300_000 }
	);
}

export async function joinBilling(personId: number, contactId: number) {
	await db().$transaction(async (tx) => {
		await join(tx, personId, contactId);
		await recordActivity(tx, {
			action: 'Fiches en double réunies',
			entityType: 'Person',
			entityId: personId
		});
	});
}

/** Two people after all: each record goes its own way, with its invoices */
export async function separateBilling(personId: number) {
	await db().$transaction(async (tx) => {
		await tx.person.update({ where: { id: personId }, data: { contactId: null } });
		await recordActivity(tx, {
			action: 'Fiche de facturation séparée',
			entityType: 'Person',
			entityId: personId
		});
	});
}

export interface BillingInput extends Uses {
	name: string;
	attention: string;
	siret: string;
	iban: string;
	notes: string;
	defaultCategoryId: number | null;
}

/** Says what a person is used for in the expenses and the invoices, and creates their record the first time */
export async function writeBilling(
	tx: Tx,
	personId: number,
	{ supplier, client, name, ...details }: BillingInput
) {
	const wanted = name.trim();
	if (!wanted) throw new BusinessError('Indiquez le nom à écrire sur les factures.');
	const person = await tx.person.findUniqueOrThrow({
		where: { id: personId },
		include: { contact: true }
	});
	const uses = kindFrom({ supplier, client }, person.contact?.kind);
	if (!person.contact && !uses.active)
		throw new BusinessError('Cochez au moins un usage : client ou fournisseur.');
	const named = await tx.contact.findUnique({
		where: { name: wanted },
		include: { persons: { select: { id: true } } }
	});
	if (named && named.id !== person.contactId) {
		if (person.contactId || named.persons.length)
			throw new BusinessError(
				'Une autre fiche porte déjà ce nom : précisez-le, par la ville par exemple.'
			);
		throw new BusinessError(
			`Une fiche « ${named.name} » existe déjà : réunissez les deux dans « Fiches en double », ou écrivez un autre nom.`
		);
	}
	const data = { ...details, ...uses, name: wanted };
	if (person.contactId) await tx.contact.update({ where: { id: person.contactId }, data });
	else {
		const { id } = await tx.contact.create({ data: { ...data, ...coordinates(person) } });
		await tx.person.update({ where: { id: personId }, data: { contactId: id } });
	}
	await recordActivity(tx, {
		action: 'Usage en facturation modifié',
		entityType: 'Person',
		entityId: personId,
		detail: wanted
	});
}
