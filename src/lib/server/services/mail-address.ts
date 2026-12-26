import { randomBytes } from 'node:crypto';
import { resolveMx, resolve4 } from 'node:dns/promises';
import {
	assess,
	formatProblem,
	nameSuggestion,
	normalizeEmail,
	parseFillerWords,
	sharedReason,
	type AddressQuality
} from '#lib/domain/mail-address';
import { currentActor } from '../actor';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { MailAddress } from '../generated/prisma/client';
import { recordActivity } from './activity';

type Client = Tx | ReturnType<typeof db>;

const actorName = () => currentActor()?.name ?? '';

export const newKey = () => randomBytes(16).toString('hex');

const domainReason = 'Le domaine n’existe pas ou ne reçoit pas de courrier.';
const domainCache = new Map<string, { at: number; problem: string | null }>();

/** Whether the domain of an address can receive mail: a mail server, or at least an address. Skipped when mail goes to the local sink. */
export async function domainProblem(email: string): Promise<string | null> {
	if (process.env.MAIL_SINK) return null;
	const domain = email.split('@')[1] ?? '';
	const cached = domainCache.get(domain);
	if (cached && Date.now() - cached.at < 30 * 86_400_000) return cached.problem;
	let problem: string | null = null;
	const timeout = <T>(work: Promise<T>) =>
		Promise.race([
			work,
			new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
		]);
	try {
		const records = await timeout(resolveMx(domain));
		if (!records.length) throw Object.assign(new Error('none'), { code: 'ENODATA' });
	} catch (error) {
		const code = (error as { code?: string }).code;
		if (code === 'ENOTFOUND' || code === 'ENODATA') {
			try {
				await timeout(resolve4(domain));
			} catch (second) {
				const again = (second as { code?: string }).code;
				if (again === 'ENOTFOUND' || again === 'ENODATA') {
					problem = domainReason;
				}
			}
		}
		// A timeout or a refusal of the resolver says nothing about the domain
	}
	domainCache.set(domain, { at: Date.now(), problem });
	return problem;
}

async function fillerWords(client: Client) {
	const { mailFillerWords } = await client.organization.findUniqueOrThrow({ where: { id: 1 } });
	return parseFillerWords(mailFillerWords);
}

/** The row of an address, created on first use; its quality comes from the free checks */
export async function ensureAddress(
	raw: string,
	client: Client = db(),
	options: { surnames?: string[]; checkDomain?: boolean } = {}
) {
	const email = normalizeEmail(raw);
	const known = await client.mailAddress.findUnique({ where: { email } });
	const verdict = assess(email, {
		fillerWords: await fillerWords(client),
		surnames: options.surnames,
		delivered: Boolean(known?.lastDeliveredAt)
	});
	let { quality, reason } = verdict;
	if (quality !== 'INVALID' && options.checkDomain) {
		const problem = await domainProblem(email);
		if (problem) ({ quality, reason } = { quality: 'INVALID', reason: problem });
	}
	// What this call did not look at stays as the full check left it
	if (known && quality !== 'INVALID' && quality !== 'SUSPECT') {
		const unseen =
			(!options.surnames && known.qualityReason === sharedReason) ||
			(!options.checkDomain && known.qualityReason === domainReason);
		if (unseen) ({ quality, qualityReason: reason } = known);
	}
	// A real delivery or a decision of the owner wins over a guess
	if (known) {
		const decided = known.confirmedAt && quality !== 'INVALID';
		const data = decided
			? { checkedAt: new Date() }
			: { quality, qualityReason: reason, checkedAt: new Date() };
		return client.mailAddress.update({ where: { id: known.id }, data });
	}
	return client.mailAddress.create({
		data: {
			email,
			key: newKey(),
			quality,
			qualityReason: reason,
			checkedAt: new Date()
		}
	});
}

/** The surnames behind each address of the register, those who use the address of who pays included */
export async function surnamesByAddress(client: Client = db()) {
	const people = await client.person.findMany({
		where: { active: true },
		select: {
			email: true,
			lastName: true,
			organisationName: true,
			payer: { select: { email: true } }
		}
	});
	const found = new Map<string, string[]>();
	for (const p of people) {
		const email = p.email || p.payer?.email;
		if (!email) continue;
		(found.get(email) ?? found.set(email, []).get(email)!).push(p.lastName || p.organisationName);
	}
	return found;
}

/**
 * Runs the free checks again on every address known, for the rules may have changed since.
 * A decision taken by hand stays. Returns how many were read and how many are newly doubtful.
 */
export async function recheckAddresses({ domains = true } = {}) {
	const [surnames, rows, words] = await Promise.all([
		surnamesByAddress(),
		db().mailAddress.findMany(),
		fillerWords(db())
	]);
	const known = new Map(rows.map((row) => [row.email, row]));
	const emails = [...new Set([...known.keys(), ...surnames.keys()])];
	const verdicts = new Map(
		emails.map((email) => [
			email,
			assess(email, {
				fillerWords: words,
				surnames: surnames.get(email),
				delivered: Boolean(known.get(email)?.lastDeliveredAt)
			})
		])
	);
	if (domains) {
		// One question per domain, a few at a time; the answers are remembered
		const samples = [
			...new Map(
				emails
					.filter((email) => verdicts.get(email)!.quality !== 'INVALID')
					.map((email) => [email.split('@')[1], email])
			).values()
		];
		for (let start = 0; start < samples.length; start += 20)
			await Promise.all(samples.slice(start, start + 20).map(domainProblem));
	}
	let doubtful = 0;
	const checkedAt = new Date();
	for (const email of emails) {
		const row = known.get(email);
		let { quality, reason } = verdicts.get(email)!;
		if (domains && quality !== 'INVALID') {
			const problem = await domainProblem(email);
			if (problem) [quality, reason] = ['INVALID', problem];
		} else if (row?.qualityReason === domainReason && !reason) {
			continue;
		}
		if (row?.confirmedAt && quality !== 'INVALID') continue;
		if (row && row.quality === quality && row.qualityReason === reason) continue;
		const watched = (q: AddressQuality) => q === 'SUSPECT' || q === 'INVALID';
		if (watched(quality) && !(row && watched(row.quality))) doubtful++;
		const data = { quality, qualityReason: reason, checkedAt };
		if (row) await db().mailAddress.update({ where: { id: row.id }, data });
		else await db().mailAddress.create({ data: { email, key: newKey(), ...data } });
	}
	return { checked: emails.length, doubtful };
}

/**
 * A person's address changed: if the old one is unsubscribed, the new one is as well.
 * The unsubscription belongs to the person, whatever the address they give next.
 */
export async function inheritUnsubscription(
	oldEmail: string,
	newEmail: string,
	client: Client = db()
) {
	const from = normalizeEmail(oldEmail);
	const to = normalizeEmail(newEmail);
	if (!from || !to || from === to) return;
	const old = await client.mailAddress.findUnique({ where: { email: from } });
	if (old?.status !== 'UNSUBSCRIBED') return;
	const target = await ensureAddress(to, client);
	if (target.status === 'ACTIVE') {
		await client.mailAddress.update({
			where: { id: target.id },
			data: {
				status: 'UNSUBSCRIBED',
				statusReason: 'Hérite de la désinscription de l’ancienne adresse.',
				statusAt: new Date(),
				statusBy: 'système',
				inheritedFrom: from
			}
		});
	}
}

export async function addressByKey(key: string) {
	if (!/^[0-9a-f]{32}$/.test(key)) return null;
	return db().mailAddress.findUnique({ where: { key } });
}

/** The person's own request: from the link of a message, no account */
export async function unsubscribeByKey(key: string, source = 'lien') {
	const address = await addressByKey(key);
	if (!address) throw new BusinessError('Ce lien de désinscription n’est pas valable.');
	if (address.status === 'UNSUBSCRIBED') return address;
	return db().$transaction(async (tx) => {
		const updated = await tx.mailAddress.update({
			where: { id: address.id },
			data: {
				status: 'UNSUBSCRIBED',
				statusReason: source === 'lien' ? 'Demandée par la personne.' : source,
				statusAt: new Date(),
				statusBy: 'personne'
			}
		});
		await tx.mailRecipient.updateMany({
			where: { addressId: address.id, state: 'PENDING' },
			data: { state: 'SKIPPED', reason: 'Désinscrite depuis le début de l’envoi.' }
		});
		return updated;
	});
}

/** The person changed their mind, from the page that confirmed their unsubscription */
export async function resubscribeByKey(key: string) {
	const address = await addressByKey(key);
	if (!address) throw new BusinessError('Ce lien n’est pas valable.');
	if (address.status !== 'UNSUBSCRIBED' || address.statusBy !== 'personne') return address;
	return db().mailAddress.update({
		where: { id: address.id },
		data: {
			status: 'ACTIVE',
			statusReason: 'Réinscrite par la personne.',
			statusAt: new Date(),
			statusBy: 'personne'
		}
	});
}

function requireReason(reason: string) {
	if (!reason.trim()) throw new BusinessError('Indiquez la raison, pour garder la preuve.');
}

/** The staff records an unsubscription asked by phone or by reply */
export async function unsubscribeByStaff(email: string, reason: string) {
	requireReason(reason);
	return db().$transaction(async (tx) => {
		const address = await ensureAddress(email, tx);
		await tx.mailAddress.update({
			where: { id: address.id },
			data: {
				status: 'UNSUBSCRIBED',
				statusReason: reason.trim(),
				statusAt: new Date(),
				statusBy: actorName()
			}
		});
		await recordActivity(tx, {
			action: 'Désinscription enregistrée',
			entityType: 'MailAddress',
			entityId: address.id,
			detail: reason
		});
	});
}

/** Only the staff, with a written reason */
export async function resubscribeByStaff(addressId: number, reason: string) {
	requireReason(reason);
	await db().$transaction(async (tx) => {
		const updated = await tx.mailAddress.update({
			where: { id: addressId },
			data: {
				status: 'ACTIVE',
				statusReason: reason.trim(),
				statusAt: new Date(),
				statusBy: actorName(),
				inheritedFrom: ''
			}
		});
		await recordActivity(tx, {
			action: 'Réinscription',
			entityType: 'MailAddress',
			entityId: updated.id,
			detail: reason
		});
	});
}

export const holdReasons = [
	'Faute de frappe probable',
	'Adresse d’un club et non d’une personne',
	'Adresse partagée par des inconnus',
	'Message revenu en erreur',
	'Autre'
];

/** Set an address aside: it receives nothing, in any sending, until someone says it is good */
export async function holdAddress(email: string, reason: string, note: string) {
	if (!reason.trim()) throw new BusinessError('Choisissez un motif.');
	return db().$transaction(async (tx) => {
		const address = await ensureAddress(email, tx);
		await tx.mailAddress.update({
			where: { id: address.id },
			data: {
				heldAt: new Date(),
				heldBy: actorName(),
				heldReason: reason.trim(),
				heldNote: note.trim(),
				confirmedAt: null,
				confirmedBy: ''
			}
		});
		await tx.mailRecipient.updateMany({
			where: { addressId: address.id, state: 'PENDING' },
			data: { state: 'SKIPPED', reason: 'Adresse mise de côté à la main.' }
		});
		await recordActivity(tx, {
			action: 'Adresse mise de côté',
			entityType: 'MailAddress',
			entityId: address.id,
			detail: `${address.email} : ${reason}`
		});
		return address.id;
	});
}

/** Good again: confirmed, so that the free checks do not doubt it any more */
export async function confirmAddress(addressId: number) {
	await db().$transaction(async (tx) => {
		const address = await tx.mailAddress.update({
			where: { id: addressId },
			data: {
				heldAt: null,
				heldBy: '',
				heldReason: '',
				heldNote: '',
				confirmedAt: new Date(),
				confirmedBy: actorName(),
				quality: 'UNPROVEN',
				qualityReason: '',
				...({} as object)
			}
		});
		// A real hard error stays: only an owner's decision on a status of error clears it
		if (address.status === 'BOUNCED') {
			await tx.mailAddress.update({
				where: { id: addressId },
				data: {
					status: 'ACTIVE',
					statusReason: 'Déclarée bonne à la main.',
					statusAt: new Date(),
					statusBy: actorName()
				}
			});
		}
		await recordActivity(tx, {
			action: 'Adresse déclarée bonne',
			entityType: 'MailAddress',
			entityId: addressId,
			detail: address.email
		});
	});
}

export type AddressFilter = 'held' | 'suspect' | 'error' | 'unsubscribed' | 'all';

export const isBlocked = (address: Pick<MailAddress, 'status' | 'quality' | 'heldAt'>) =>
	address.status !== 'ACTIVE' ||
	Boolean(address.heldAt) ||
	address.quality === 'SUSPECT' ||
	address.quality === 'INVALID';

/** Why an address receives nothing, for the lists; null when it can receive */
export function blockReason(
	address: Pick<
		MailAddress,
		'status' | 'quality' | 'heldAt' | 'confirmedAt' | 'qualityReason' | 'statusReason'
	>
) {
	if (address.status === 'UNSUBSCRIBED') return 'Désinscrite';
	if (address.status === 'COMPLAINED') return 'A signalé un message comme indésirable';
	if (address.status === 'BOUNCED') return 'En erreur';
	if (address.heldAt) return 'À vérifier (mise de côté)';
	if (address.quality === 'INVALID') return address.qualityReason || 'Invalide';
	if (address.quality === 'SUSPECT' && !address.confirmedAt)
		return address.qualityReason || 'Douteuse';
	return null;
}

export async function listAddresses(filter: AddressFilter = 'all') {
	const where =
		filter === 'held'
			? { heldAt: { not: null } }
			: filter === 'suspect'
				? {
						quality: { in: ['SUSPECT' as const, 'INVALID' as const] },
						heldAt: null,
						confirmedAt: null
					}
				: filter === 'error'
					? { status: { in: ['BOUNCED' as const, 'COMPLAINED' as const] } }
					: filter === 'unsubscribed'
						? { status: 'UNSUBSCRIBED' as const }
						: {
								OR: [
									{ heldAt: { not: null } },
									{ status: { not: 'ACTIVE' as const } },
									{ quality: { in: ['SUSPECT' as const, 'INVALID' as const] }, confirmedAt: null }
								]
							};
	return db().mailAddress.findMany({ where, orderBy: [{ heldAt: 'desc' }, { email: 'asc' }] });
}

/**
 * Addresses one letter away from the name of the person. They receive messages as usual, for the name
 * may be the wrong one: someone looks, then corrects the address or declares it good.
 */
export async function listNameDoubts() {
	const [people, addresses] = await Promise.all([
		db().person.findMany({
			where: { active: true, kind: 'INDIVIDUAL', email: { not: '' } },
			select: { email: true, firstName: true, lastName: true },
			orderBy: { email: 'asc' }
		}),
		db().mailAddress.findMany({
			where: { status: 'ACTIVE', heldAt: null, confirmedAt: null }
		})
	]);
	const open = new Map(addresses.filter((a) => !isBlocked(a)).map((a) => [a.email, a]));
	const found = new Map<string, { address: MailAddress; name: string; suggestion: string }>();
	for (const p of people) {
		const address = open.get(p.email);
		const suggestion = address && nameSuggestion(p.email, p.firstName, p.lastName);
		if (address && suggestion && !found.has(p.email))
			found.set(p.email, { address, name: `${p.firstName} ${p.lastName}`, suggestion });
	}
	return [...found.values()];
}

export async function addressCounts() {
	const [held, suspect, error, unsubscribed] = await Promise.all([
		db().mailAddress.count({ where: { heldAt: { not: null } } }),
		db().mailAddress.count({
			where: { quality: { in: ['SUSPECT', 'INVALID'] }, heldAt: null, confirmedAt: null }
		}),
		db().mailAddress.count({ where: { status: { in: ['BOUNCED', 'COMPLAINED'] } } }),
		db().mailAddress.count({ where: { status: 'UNSUBSCRIBED' } })
	]);
	return { held, suspect, error, unsubscribed };
}

export const qualityOf = (address: Pick<MailAddress, 'quality'>): AddressQuality => address.quality;

export function requireAddress(raw: string) {
	const problem = formatProblem(raw);
	if (problem) throw new BusinessError(problem);
	return normalizeEmail(raw);
}
