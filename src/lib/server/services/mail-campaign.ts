import {
	greeting,
	nameSuggestion,
	normalizeEmail,
	sharedByStrangers
} from '#lib/domain/mail-address';
import { contentHash, renderMessage, type Brand } from '#lib/domain/mail-template';
import { currentActor } from '../actor';
import { checkPassword } from '../auth';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { MailAddress, MailCampaign, MailRecipient } from '../generated/prisma/client';
import { recordActivity } from './activity';
import { syncBilling } from './contact-links';
import { bulkRefusal, deliver } from './mail';
import {
	blockReason,
	domainProblem,
	ensureAddress,
	requireAddress,
	surnamesByAddress
} from './mail-address';
import { displayName } from './members';
import { getSender, requireSender, senderOf, senderRefusal } from './mail-sender';
import { resolveAudiences, type AddressPerson } from './mail-audience';

type Client = Tx | ReturnType<typeof db>;

const actorName = () => currentActor()?.name ?? '';
const origin = () => (process.env.ORIGIN ?? '').replace(/\/$/, '') || 'http://localhost:3000';

export const hashOf = (
	c: Pick<MailCampaign, 'subject' | 'preview' | 'body' | 'signer' | 'senderId'>
) => contentHash([c.subject, c.preview, c.body, c.signer, String(c.senderId ?? '')]);

/** `onScreen`: the logo is read from this very site, whatever address the site is served on */
export async function brandOf(client: Client = db(), onScreen = false): Promise<Brand> {
	const org = await client.organization.findUniqueOrThrow({ where: { id: 1 } });
	return {
		name: org.name,
		address: [org.address, `${org.zipCode} ${org.city}`.trim()].filter(Boolean).join(', '),
		phone: org.phone,
		email: org.mailReplyTo || org.email,
		siteUrl: org.mailSiteUrl,
		logoUrl: org.logoMimeType
			? `${onScreen ? '' : origin()}/communication/logo?v=${org.logo?.length ?? 0}${org.mailLogoWhite ? 'w' : ''}`
			: '',
		color: org.mailBrandColor,
		accent: org.mailAccentColor,
		signature: org.mailSignature,
		footer: org.mailFooter
	};
}

export async function listCampaigns() {
	const campaigns = await db().mailCampaign.findMany({
		orderBy: { id: 'desc' },
		include: { author: { select: { name: true } }, _count: { select: { recipients: true } } }
	});
	const sent = await db().mailRecipient.groupBy({
		by: ['campaignId'],
		where: { state: 'SENT' },
		_count: { _all: true }
	});
	const counts = new Map(sent.map((s) => [s.campaignId, s._count._all]));
	return campaigns.map((c) => ({ ...c, sentCount: counts.get(c.id) ?? 0 }));
}

export async function getCampaign(id: number) {
	const campaign = await db().mailCampaign.findUnique({
		where: { id },
		include: { author: { select: { name: true } } }
	});
	if (!campaign) throw new BusinessError('Ce message n’existe pas.');
	return campaign;
}

function editable(campaign: MailCampaign) {
	if (campaign.state !== 'DRAFT')
		throw new BusinessError('Un message envoyé ne se modifie plus : dupliquez-le.');
}

const idsOf = (list: string) => list.split(',').map(Number).filter(Boolean);
/** The audiences and the mailing lists a message goes to */
export const publicOf = (c: Pick<MailCampaign, 'audienceIds' | 'groupIds'>) => ({
	audiences: idsOf(c.audienceIds),
	lists: idsOf(c.groupIds)
});

/** A message to one mailing list, its addresses already in */
export async function writeToList(authorId: number, listId: number) {
	const created = await createCampaign(authorId);
	await setPublic(created.id, [], [listId]);
	return created;
}

export async function createCampaign(authorId: number) {
	return db().$transaction(async (tx) => {
		const created = await tx.mailCampaign.create({ data: { authorId } });
		await recordActivity(tx, {
			action: 'Message créé',
			entityType: 'MailCampaign',
			entityId: created.id
		});
		return created;
	});
}

export async function duplicateCampaign(id: number, authorId: number) {
	const source = await getCampaign(id);
	const created = await db().mailCampaign.create({
		data: {
			authorId,
			subject: source.subject,
			preview: source.preview,
			body: source.body,
			signer: source.signer,
			audienceIds: source.audienceIds,
			groupIds: source.groupIds
		}
	});
	await recalculate(created.id);
	return created;
}

export interface MessageInput {
	subject: string;
	preview: string;
	body: string;
	signer: string;
	senderId?: number | null;
}

export async function saveMessage(id: number, input: MessageInput, userId: number) {
	const campaign = await getCampaign(id);
	editable(campaign);
	const subject = input.subject.replace(/\s+/g, ' ').trim();
	if (subject.length > 200) throw new BusinessError('L’objet est trop long.');
	if (input.body.length > 100_000) throw new BusinessError('Le message est trop long.');
	const senderId = input.senderId ?? null;
	if (senderId) await getSender(senderId);
	// Someone may correct the text of a message prepared under an address they cannot use themselves
	if ((await senderOf(senderId)).id !== (await senderOf(campaign.senderId)).id)
		await requireSender(userId, senderId);
	return db().mailCampaign.update({
		where: { id },
		data: {
			senderId,
			subject,
			preview: input.preview.replace(/\s+/g, ' ').trim().slice(0, 200),
			body: input.body,
			signer: input.signer.replace(/\s+/g, ' ').trim().slice(0, 200)
		}
	});
}

export async function deleteDraft(id: number) {
	const campaign = await getCampaign(id);
	if (campaign.state !== 'DRAFT') throw new BusinessError('Seul un brouillon se supprime.');
	await db().$transaction(async (tx) => {
		await tx.mailCampaign.delete({ where: { id } });
		await recordActivity(tx, {
			action: 'Brouillon supprimé',
			entityType: 'MailCampaign',
			entityId: id,
			detail: campaign.subject
		});
	});
}

const peopleJson = (people: AddressPerson[]) =>
	JSON.stringify(
		people.map((p) => ({
			id: p.id,
			name: p.name,
			firstName: p.firstName,
			lastName: p.lastName,
			adult: p.adult ?? null
		}))
	);

export const parsePeople = (json: string): (AddressPerson & { adult: boolean | undefined })[] => {
	try {
		return (
			JSON.parse(json) as {
				id: number | null;
				name: string;
				firstName: string;
				lastName: string;
				adult: boolean | null;
			}[]
		).map((p) => ({
			...p,
			adult: p.adult ?? undefined
		}));
	} catch {
		return [];
	}
};

const SKIP_BLOCK = 'Adresse écartée : ';

/** The rows that have not left follow their address: set aside, or good again */
async function refreshStates(client: Client, campaignId: number) {
	const rows = await client.mailRecipient.findMany({
		where: { campaignId, state: { in: ['PENDING', 'SKIPPED'] }, removed: false },
		include: { address: true }
	});
	for (const row of rows) {
		const next = stateFor(row.address);
		// A row skipped for another reason (a cancelled sending) is not brought back
		if (
			row.state === 'SKIPPED' &&
			!row.reason.startsWith(SKIP_BLOCK) &&
			!/^Désinscrite|^Adresse mise/.test(row.reason)
		)
			continue;
		if (next.state !== row.state || next.reason !== row.reason) {
			await client.mailRecipient.update({ where: { id: row.id }, data: next });
		}
	}
}

/** Keeps the rows that say whether an address may receive in step with the address itself */
function stateFor(address: MailAddress) {
	const reason = blockReason(address);
	return reason
		? { state: 'SKIPPED' as const, reason: `${SKIP_BLOCK}${reason}` }
		: { state: 'PENDING' as const, reason: '' };
}

/**
 * Computes the public of a draft from its audiences and mailing lists. People added or removed by hand stay as they are;
 * those who joined or left the audience come or go. The check of the addresses has to be done again.
 */
export async function recalculate(id: number) {
	const campaign = await getCampaign(id);
	editable(campaign);
	const { audiences, lists } = publicOf(campaign);
	const resolved =
		audiences.length || lists.length
			? await resolveAudiences(audiences, lists)
			: { addresses: [], withoutAddress: 0 };
	await db().$transaction(async (tx) => {
		const current = await tx.mailRecipient.findMany({
			where: { campaignId: id },
			include: { address: true }
		});
		const byEmail = new Map(current.map((r) => [r.address.email, r]));
		const surnames = await surnamesByAddress(tx);
		const keep = new Set<string>();
		for (const item of resolved.addresses) {
			keep.add(item.email);
			const address = await ensureAddress(item.email, tx, {
				surnames: surnames.get(item.email)
			});
			const existing = byEmail.get(item.email);
			const state = stateFor(address);
			if (existing) {
				await tx.mailRecipient.update({
					where: { id: existing.id },
					data: { people: peopleJson(item.people), ...(existing.removed ? {} : state) }
				});
			} else {
				await tx.mailRecipient.create({
					data: {
						campaignId: id,
						addressId: address.id,
						people: peopleJson(item.people),
						origin: 'AUDIENCE',
						...state
					}
				});
			}
		}
		for (const row of current) {
			if (keep.has(row.address.email) || row.origin === 'ADDED') continue;
			await tx.mailRecipient.delete({ where: { id: row.id } });
		}
		await refreshStates(tx, id);
		await tx.mailCampaign.update({
			where: { id },
			data: { addressesReviewedAt: null, addressesReviewedBy: '' }
		});
	});
	return resolved;
}

/** An address to correct, and whom the correction touches */
export async function addressToCorrect(id: number) {
	const address = await db().mailAddress.findUnique({ where: { id } });
	if (!address) throw new BusinessError('Cette adresse n’existe pas.');
	if (address.status === 'UNSUBSCRIBED' || address.status === 'COMPLAINED')
		throw new BusinessError(
			'Cette personne ne veut plus de messages : son adresse se change dans sa fiche, et la nouvelle restera désinscrite.'
		);
	const [people, account] = await Promise.all([
		db().person.findMany({
			where: { email: address.email },
			orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
		}),
		db().user.findFirst({ where: { email: address.email, active: true }, select: { name: true } })
	]);
	return {
		address,
		people: people.map((p) => ({ id: p.id, name: displayName(p) })),
		account: account?.name ?? '',
		/** The address as the name would write it, when a letter sets them apart */
		byName:
			people.map((p) => nameSuggestion(address.email, p.firstName, p.lastName)).find(Boolean) ?? '',
		strangers: sharedByStrangers(people.map((p) => p.lastName || p.organisationName))
	};
}

/**
 * Replaces a wrong address by the right one: for everyone in the register who has it, and in the
 * messages not sent yet. The old one goes away, unless a message already sent refers to it.
 */
export async function correctAddress(id: number, raw: string) {
	const { address: old } = await addressToCorrect(id);
	const email = requireAddress(raw);
	if (email === old.email) throw new BusinessError('C’est la même adresse : corrigez-la.');
	const problem = await domainProblem(email);
	if (problem) throw new BusinessError(problem);
	return db().$transaction(async (tx) => {
		const people = await tx.person.findMany({ where: { email: old.email } });
		for (const person of people) {
			// An import must not bring the wrong address back
			const edited = new Set(person.editedFields.split(',').filter(Boolean)).add('email');
			await syncBilling(
				tx,
				await tx.person.update({
					where: { id: person.id },
					data: { email, editedFields: [...edited].join(',') }
				}),
				{ known: true }
			);
		}
		const next = await ensureAddress(email, tx, {
			surnames: (await surnamesByAddress(tx)).get(email)
		});

		const drafts = await tx.mailRecipient.findMany({
			where: { addressId: old.id, campaign: { state: 'DRAFT' } }
		});
		for (const row of drafts) {
			const twin = await tx.mailRecipient.findUnique({
				where: { campaignId_addressId: { campaignId: row.campaignId, addressId: next.id } }
			});
			if (twin) {
				const merged = parsePeople(twin.people);
				for (const p of parsePeople(row.people))
					if (!merged.some((m) => m.id === p.id && m.name === p.name)) merged.push(p);
				await tx.mailRecipient.update({
					where: { id: twin.id },
					data: { people: peopleJson(merged) }
				});
				await tx.mailRecipient.delete({ where: { id: row.id } });
			} else {
				await tx.mailRecipient.update({
					where: { id: row.id },
					data: { addressId: next.id, ...(row.removed ? {} : stateFor(next)) }
				});
			}
			await tx.mailCampaign.update({
				where: { id: row.campaignId },
				data: { addressesReviewedAt: null, addressesReviewedBy: '' }
			});
		}

		if (await tx.mailRecipient.count({ where: { addressId: old.id } })) {
			// Kept for the history: it receives nothing and needs no attention any more
			await tx.mailAddress.update({
				where: { id: old.id },
				data: {
					status: 'ACTIVE',
					quality: 'INVALID',
					qualityReason: `Corrigée en ${email}`,
					heldAt: null,
					heldBy: '',
					heldReason: '',
					heldNote: '',
					confirmedAt: new Date(),
					confirmedBy: actorName()
				}
			});
		} else await tx.mailAddress.delete({ where: { id: old.id } });

		await recordActivity(tx, {
			action: 'Adresse corrigée',
			entityType: 'MailAddress',
			entityId: next.id,
			detail: `${old.email} → ${email}`
		});
		return { email, people: people.length, blocked: blockReason(next) };
	});
}

export async function setPublic(id: number, audienceIds: number[], listIds: number[] = []) {
	const campaign = await getCampaign(id);
	editable(campaign);
	await db().mailCampaign.update({
		where: { id },
		data: {
			audienceIds: [...new Set(audienceIds)].join(','),
			groupIds: [...new Set(listIds)].join(',')
		}
	});
	return recalculate(id);
}

export type RecipientFilter = 'all' | 'held' | 'unproven' | 'removed' | 'added' | 'skipped';

export async function listRecipients(id: number, filter: RecipientFilter = 'all', q = '') {
	const rows = await db().mailRecipient.findMany({
		where: { campaignId: id },
		include: { address: true },
		orderBy: { address: { email: 'asc' } }
	});
	const needle = q.trim().toLowerCase();
	return rows
		.map((r) => ({ ...r, peopleList: parsePeople(r.people), blocked: blockReason(r.address) }))
		.filter((r) => {
			if (
				needle &&
				!r.address.email.includes(needle) &&
				!r.peopleList.some((p) => p.name.toLowerCase().includes(needle))
			)
				return false;
			if (filter === 'held') return Boolean(r.address.heldAt) || r.blocked !== null;
			if (filter === 'unproven') return r.address.quality === 'UNPROVEN' && !r.blocked;
			if (filter === 'removed') return r.removed;
			if (filter === 'added') return r.origin === 'ADDED';
			if (filter === 'skipped') return r.blocked !== null;
			return true;
		});
}

export async function recipientCounts(id: number) {
	const rows = await db().mailRecipient.findMany({
		where: { campaignId: id },
		include: { address: true }
	});
	const counts = {
		total: rows.length,
		kept: 0,
		removed: 0,
		added: 0,
		blocked: 0,
		unproven: 0,
		sent: 0,
		pending: 0,
		failed: 0,
		skipped: 0
	};
	for (const r of rows) {
		const blocked = blockReason(r.address) !== null;
		if (r.removed) counts.removed++;
		else if (blocked) counts.blocked++;
		else counts.kept++;
		if (r.origin === 'ADDED') counts.added++;
		if (!r.removed && !blocked && r.address.quality === 'UNPROVEN') counts.unproven++;
		if (r.state === 'SENT') counts.sent++;
		if (r.state === 'PENDING' || r.state === 'SENDING') counts.pending++;
		if (r.state === 'FAILED') counts.failed++;
		if (r.state === 'SKIPPED') counts.skipped++;
	}
	return counts;
}

async function recipientOf(campaignId: number, recipientId: number) {
	const row = await db().mailRecipient.findUnique({ where: { id: recipientId } });
	if (!row || row.campaignId !== campaignId)
		throw new BusinessError('Cette adresse n’est pas dans ce message.');
	return row;
}

/** Takes an address out of this message only; the audience does not change */
export async function removeRecipients(campaignId: number, recipientIds: number[]) {
	editable(await getCampaign(campaignId));
	for (const rid of recipientIds) {
		await recipientOf(campaignId, rid);
		await db().mailRecipient.update({
			where: { id: rid },
			data: { removed: true, removedBy: actorName(), removedAt: new Date() }
		});
	}
	await db().mailCampaign.update({
		where: { id: campaignId },
		data: { addressesReviewedAt: null, addressesReviewedBy: '' }
	});
}

export async function restoreRecipients(campaignId: number, recipientIds: number[]) {
	editable(await getCampaign(campaignId));
	for (const rid of recipientIds) {
		await recipientOf(campaignId, rid);
		await db().mailRecipient.update({
			where: { id: rid },
			data: { removed: false, removedBy: '', removedAt: null }
		});
	}
	await db().mailCampaign.update({
		where: { id: campaignId },
		data: { addressesReviewedAt: null, addressesReviewedBy: '' }
	});
}

/** Adds someone to this message only: a person of the register, or an address typed by hand */
export async function addRecipient(
	campaignId: number,
	input: { personId?: number; email?: string; name?: string }
) {
	editable(await getCampaign(campaignId));
	let email: string;
	let people: AddressPerson[];
	if (input.personId) {
		const person = await db().person.findUnique({
			where: { id: input.personId },
			include: { payer: true }
		});
		if (!person) throw new BusinessError('Cette personne n’existe pas.');
		email = normalizeEmail(person.email || person.payer?.email || '');
		if (!email) throw new BusinessError('Cette personne n’a pas d’adresse e-mail.');
		people = [
			{
				id: person.id,
				name: `${person.firstName} ${person.lastName}`.trim() || person.organisationName,
				firstName: person.firstName,
				lastName: person.lastName,
				adult: undefined
			}
		];
	} else {
		email = requireAddress(input.email ?? '');
		const name = (input.name ?? '').trim() || email;
		people = [{ id: null, name, firstName: '', lastName: '', adult: undefined }];
	}
	const address = await ensureAddress(email, db(), { checkDomain: true });
	if (address.status === 'UNSUBSCRIBED')
		throw new BusinessError('Cette adresse s’est désinscrite : on ne peut pas lui écrire.');
	if (address.quality === 'INVALID')
		throw new BusinessError(`Adresse refusée : ${address.qualityReason}`);
	const state = stateFor(address);
	const existing = await db().mailRecipient.findUnique({
		where: { campaignId_addressId: { campaignId, addressId: address.id } }
	});
	if (existing) {
		await db().mailRecipient.update({
			where: { id: existing.id },
			data: { removed: false, removedBy: '', removedAt: null, ...state }
		});
	} else {
		await db().mailRecipient.create({
			data: {
				campaignId,
				addressId: address.id,
				people: peopleJson(people),
				origin: 'ADDED',
				...state
			}
		});
	}
	await db().mailCampaign.update({
		where: { id: campaignId },
		data: { addressesReviewedAt: null, addressesReviewedBy: '' }
	});
}

export async function markAddressesReviewed(id: number) {
	editable(await getCampaign(id));
	await db().mailCampaign.update({
		where: { id },
		data: { addressesReviewedAt: new Date(), addressesReviewedBy: actorName() }
	});
}

// ------------------------------------------------------------------ test

export const MAX_TEST_ADDRESSES = 5;

export async function testAddressesOf(userId: number) {
	return db().mailTestAddress.findMany({ where: { userId }, orderBy: { email: 'asc' } });
}

export async function saveTestAddress(userId: number, rawEmail: string, label: string) {
	const email = requireAddress(rawEmail);
	await db().mailTestAddress.upsert({
		where: { userId_email: { userId, email } },
		update: { label: label.trim() },
		create: { userId, email, label: label.trim() }
	});
}

export async function removeTestAddress(userId: number, id: number) {
	await db().mailTestAddress.deleteMany({ where: { id, userId } });
}

export interface TestResult {
	email: string;
	ok: boolean;
	error: string;
}

/** The message as it will be read, to addresses of the sender's choice; it changes no state and counts nowhere */
export async function sendTest(
	campaignId: number,
	userId: number,
	emails: string[]
): Promise<TestResult[]> {
	const campaign = await getCampaign(campaignId);
	const targets = [
		...new Set(
			emails
				.map((e) => e.trim())
				.filter(Boolean)
				.map(requireAddress)
		)
	];
	if (!targets.length) throw new BusinessError('Indiquez au moins une adresse.');
	if (targets.length > MAX_TEST_ADDRESSES)
		throw new BusinessError(`Au plus ${MAX_TEST_ADDRESSES} adresses par test.`);
	if (!campaign.subject.trim()) throw new BusinessError('Donnez d’abord un objet au message.');
	await requireSender(userId, campaign.senderId);
	const brand = await brandOf();
	const sender = await senderOf(campaign.senderId);
	const hash = hashOf(campaign);
	const results: TestResult[] = [];
	for (const email of targets) {
		const rendered = renderMessage(brand, {
			subject: campaign.subject,
			preview: campaign.preview,
			body: campaign.body,
			signer: campaign.signer,
			greeting: 'Bonjour,',
			unsubscribeUrl: `${origin()}/desinscription/test`,
			privacyUrl: '',
			test: true
		});
		const outcome = await deliver({
			to: email,
			senderId: sender.id,
			from: { name: sender.name, address: sender.email },
			replyTo: sender.replyTo || undefined,
			subject: rendered.subject,
			text: rendered.text,
			html: rendered.html,
			headers: { 'X-Message-Type': 'test' }
		});
		const ok = 'messageId' in outcome;
		const error = ok ? '' : outcome.message;
		await db().mailTestSend.create({
			data: { campaignId, email, userId, contentHash: hash, ok, error: error.slice(0, 450) }
		});
		results.push({ email, ok, error });
	}
	await db().$transaction((tx) =>
		recordActivity(tx, {
			action: 'Test de message envoyé',
			entityType: 'MailCampaign',
			entityId: campaignId,
			detail: targets.join(', ')
		})
	);
	return results;
}

/** The last test: fresh when the message has not changed since */
export async function testStatus(campaign: MailCampaign) {
	const last = await db().mailTestSend.findFirst({
		where: { campaignId: campaign.id, ok: true },
		orderBy: { id: 'desc' }
	});
	if (!last) return { state: 'none' as const };
	const sameTime = await db().mailTestSend.findMany({
		where: { campaignId: campaign.id, ok: true, contentHash: last.contentHash },
		orderBy: { id: 'desc' },
		take: MAX_TEST_ADDRESSES
	});
	return {
		state: last.contentHash === hashOf(campaign) ? ('fresh' as const) : ('stale' as const),
		at: last.sentAt,
		emails: [
			...new Set(
				sameTime
					.filter((t) => t.sentAt.getTime() >= last.sentAt.getTime() - 60_000)
					.map((t) => t.email)
			)
		]
	};
}

export const lastTestResults = (campaignId: number) =>
	db().mailTestSend.findMany({
		where: { campaignId },
		orderBy: { id: 'desc' },
		take: MAX_TEST_ADDRESSES
	});

// ------------------------------------------------------------------ sending

/** What stops a message from leaving, in words; empty when this person can send it */
export async function blockers(campaign: MailCampaign, userId: number) {
	const stops: string[] = [];
	const notAllowed = await senderRefusal(userId, campaign.senderId);
	if (notAllowed) stops.push(notAllowed);
	const brand = await brandOf();
	const rendered = renderMessage(brand, {
		subject: campaign.subject,
		preview: campaign.preview,
		body: campaign.body,
		signer: campaign.signer,
		greeting: 'Bonjour,',
		unsubscribeUrl: `${origin()}/desinscription/x`,
		privacyUrl: ''
	});
	stops.push(...rendered.problems.filter((p) => /vide/.test(p)));
	const counts = await recipientCounts(campaign.id);
	if (!counts.kept) stops.push('Aucune adresse ne recevra ce message.');
	if (!campaign.addressesReviewedAt) stops.push('Les adresses n’ont pas été vérifiées.');
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	if (org.mailTestRequired) {
		const test = await testStatus(campaign);
		if (test.state === 'none') stops.push('Aucun test n’a été envoyé.');
		else if (test.state === 'stale')
			stops.push('Le message a changé depuis le dernier test : refaites un test.');
	}
	const refusal = bulkRefusal();
	if (refusal) stops.push(refusal);
	return { stops, warnings: rendered.problems.filter((p) => !/vide/.test(p)), counts };
}

/** Whether launching or resuming this message asks for the password again: a large public cannot be called back */
export async function passwordRequired(campaignId: number) {
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	if (!org.mailPasswordAbove) return false;
	return (await recipientCounts(campaignId)).kept > org.mailPasswordAbove;
}

export async function confirmSender(
	campaignId: number,
	email: string,
	password: string,
	client = ''
) {
	if (!(await passwordRequired(campaignId))) return;
	if (!password) throw new BusinessError('Ressaisissez votre mot de passe pour lancer cet envoi.');
	await checkPassword(email, password, 'Mot de passe incorrect : rien n’est parti.', client);
}

export async function startSending(id: number, userId: number) {
	const campaign = await getCampaign(id);
	editable(campaign);
	const { stops } = await blockers(campaign, userId);
	if (stops.length) throw new BusinessError(stops[0]!);
	const sender = await senderOf(campaign.senderId);
	const brand = await brandOf();
	const rendered = renderMessage(brand, {
		subject: campaign.subject,
		preview: campaign.preview,
		body: campaign.body,
		signer: campaign.signer,
		greeting: 'Bonjour,',
		unsubscribeUrl: `${origin()}/desinscription/…`,
		privacyUrl: ''
	});
	await db().$transaction(async (tx) => {
		await refreshStates(tx, id);
		await tx.mailCampaign.update({
			where: { id },
			data: {
				state: 'SENDING',
				// A new default address must not change the sender halfway
				senderId: sender.id,
				startedAt: new Date(),
				renderedHtml: rendered.html,
				renderedText: rendered.text,
				pausedReason: ''
			}
		});
		await recordActivity(tx, {
			action: 'Envoi lancé',
			entityType: 'MailCampaign',
			entityId: id,
			detail: campaign.subject
		});
	});
}

export async function pauseSending(id: number, reason = 'Suspendu à la main.') {
	const campaign = await getCampaign(id);
	if (campaign.state !== 'SENDING')
		throw new BusinessError('Ce message n’est pas en cours d’envoi.');
	await db().mailCampaign.update({
		where: { id },
		data: { state: 'PAUSED', pausedReason: reason }
	});
}

export async function resumeSending(id: number, userId: number) {
	const campaign = await getCampaign(id);
	if (campaign.state !== 'PAUSED') throw new BusinessError('Ce message n’est pas suspendu.');
	await requireSender(userId, campaign.senderId);
	await db().mailCampaign.update({ where: { id }, data: { state: 'SENDING', pausedReason: '' } });
}

export async function cancelSending(id: number) {
	const campaign = await getCampaign(id);
	if (!['SENDING', 'PAUSED'].includes(campaign.state))
		throw new BusinessError('Ce message n’est pas en cours d’envoi.');
	await db().$transaction(async (tx) => {
		await tx.mailRecipient.updateMany({
			where: { campaignId: id, state: { in: ['PENDING', 'SENDING'] } },
			data: { state: 'SKIPPED', reason: 'Envoi annulé.' }
		});
		await tx.mailCampaign.update({
			where: { id },
			data: { state: 'CANCELLED', finishedAt: new Date() }
		});
		await recordActivity(tx, {
			action: 'Envoi annulé',
			entityType: 'MailCampaign',
			entityId: id,
			detail: campaign.subject
		});
	});
}

export async function sendingStats(id: number) {
	const groups = await db().mailRecipient.groupBy({
		by: ['state', 'removed'],
		where: { campaignId: id },
		_count: { _all: true }
	});
	const n = (state: string) =>
		groups.filter((g) => g.state === state && !g.removed).reduce((s, g) => s + g._count._all, 0);
	const sent = n('SENT');
	const failed = n('FAILED');
	const unsubscribed = await db().mailRecipient.count({
		where: { campaignId: id, state: 'SENT', address: { status: 'UNSUBSCRIBED' } }
	});
	const skipped = groups
		.filter((g) => g.state === 'SKIPPED' && !g.removed)
		.reduce((s, g) => s + g._count._all, 0);
	const attempted = sent + failed;
	return {
		sent,
		failed,
		pending: n('PENDING') + n('SENDING'),
		skipped,
		unsubscribed,
		refusedPercent: attempted ? Math.round((failed / attempted) * 100) : 0
	};
}

export const sendingErrors = (id: number) =>
	db().mailRecipient.findMany({
		where: { campaignId: id, state: 'FAILED' },
		include: { address: true },
		orderBy: { id: 'asc' },
		take: 200
	});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STALE_MS = 10 * 60_000;

export interface BatchSummary {
	sent: number;
	failed: number;
	skipped: number;
	paused: string | null;
	remaining: number;
}

/**
 * Sends a batch of the messages being sent, then hands back: the host has no permanent process,
 * so a scheduled task (or a visit to the follow-up page) calls this again and again.
 */
export async function processQueue(
	options: { seconds?: number; now?: () => Date } = {}
): Promise<BatchSummary> {
	const now = options.now ?? (() => new Date());
	const org = await db().organization.findUniqueOrThrow({ where: { id: 1 } });
	const budgetMs = (options.seconds ?? org.mailBatchSeconds) * 1000;
	const started = Date.now();
	const summary: BatchSummary = { sent: 0, failed: 0, skipped: 0, paused: null, remaining: 0 };
	// A batch cut short left rows locked: they go back in line
	await db().mailRecipient.updateMany({
		where: { state: 'SENDING', lockedAt: { lt: new Date(now().getTime() - STALE_MS) } },
		data: { state: 'PENDING', lockedAt: null }
	});
	const refusal = bulkRefusal();
	const campaigns = await db().mailCampaign.findMany({
		where: { state: 'SENDING' },
		orderBy: { id: 'asc' }
	});
	for (const campaign of campaigns) {
		if (refusal) {
			await db().mailCampaign.update({
				where: { id: campaign.id },
				data: { state: 'PAUSED', pausedReason: refusal }
			});
			summary.paused = refusal;
			continue;
		}
		const brand = await brandOf();
		let sentHour = await db().mailRecipient.count({
			where: { state: 'SENT', sentAt: { gte: new Date(now().getTime() - 3_600_000) } }
		});
		let sentDay = await db().mailRecipient.count({
			where: { state: 'SENT', sentAt: { gte: new Date(now().getTime() - 86_400_000) } }
		});
		while (Date.now() - started < budgetMs) {
			if (sentHour >= org.mailMaxPerHour || sentDay >= org.mailMaxPerDay) break;
			// A pause or a cancellation asked meanwhile is obeyed before the next message
			const state = await db().mailCampaign.findUnique({
				where: { id: campaign.id },
				select: { state: true }
			});
			if (state?.state !== 'SENDING') break;
			// Addresses never written to go first: the breaker then reacts before most of the public has left
			const candidates = await db().mailRecipient.findMany({
				where: {
					campaignId: campaign.id,
					state: 'PENDING',
					removed: false,
					OR: [{ nextTryAt: null }, { nextTryAt: { lte: now() } }]
				},
				include: { address: true },
				orderBy: [{ id: 'asc' }],
				take: 60
			});
			const row = candidates.sort(
				(a, b) =>
					Number(b.address.quality === 'UNPROVEN') - Number(a.address.quality === 'UNPROVEN')
			)[0];
			if (!row) break;
			const locked = await db().mailRecipient.updateMany({
				where: { id: row.id, state: 'PENDING' },
				data: { state: 'SENDING', lockedAt: now() }
			});
			if (!locked.count) continue;
			const result = await sendOne(campaign, row, row.address, brand, now());
			if (typeof result === 'object') {
				await db().mailCampaign.updateMany({
					where: { id: campaign.id, state: 'SENDING' },
					data: { state: 'PAUSED', pausedReason: result.senderRefused }
				});
				summary.paused = result.senderRefused;
				break;
			}
			summary[result]++;
			if (result === 'sent') {
				sentHour++;
				sentDay++;
			}
			const tripped = await breaker(campaign.id, org.mailBreakerPercent);
			if (tripped) {
				await db().mailCampaign.update({
					where: { id: campaign.id },
					data: { state: 'PAUSED', pausedReason: tripped }
				});
				summary.paused = tripped;
				break;
			}
			if (org.mailDelayMs > 0) await sleep(org.mailDelayMs);
		}
		const left = await db().mailRecipient.count({
			where: { campaignId: campaign.id, state: { in: ['PENDING', 'SENDING'] }, removed: false }
		});
		summary.remaining += left;
		const fresh = await db().mailCampaign.findUniqueOrThrow({ where: { id: campaign.id } });
		if (!left && fresh.state === 'SENDING') {
			await db().mailCampaign.update({
				where: { id: campaign.id },
				data: { state: 'SENT', finishedAt: now() }
			});
		}
	}
	return summary;
}

async function sendOne(
	campaign: MailCampaign,
	row: MailRecipient,
	_address: MailAddress,
	brand: Brand,
	at: Date
): Promise<'sent' | 'failed' | 'skipped' | { senderRefused: string }> {
	// Read again just before writing: an unsubscription or a hold made since the start is obeyed
	const address = await db().mailAddress.findUniqueOrThrow({ where: { id: row.addressId } });
	const reason = blockReason(address);
	if (reason) {
		await db().mailRecipient.update({
			where: { id: row.id },
			data: { state: 'SKIPPED', reason: `${SKIP_BLOCK}${reason}`, lockedAt: null }
		});
		return 'skipped';
	}
	const people = parsePeople(row.people);
	const unsubscribeUrl = `${origin()}/desinscription/${address.key}`;
	const rendered = renderMessage(brand, {
		subject: campaign.subject,
		preview: campaign.preview,
		body: campaign.body,
		signer: campaign.signer,
		greeting: greeting(people.map((p) => ({ firstName: p.firstName, adult: p.adult }))),
		unsubscribeUrl,
		privacyUrl: ''
	});
	const sender = await senderOf(campaign.senderId);
	const outcome = await deliver({
		to: address.email,
		senderId: sender.id,
		subject: rendered.subject,
		text: rendered.text,
		html: rendered.html,
		from: { name: sender.name, address: sender.email },
		replyTo: sender.replyTo || undefined,
		headers: {
			'List-Unsubscribe': `<${unsubscribeUrl}>`,
			...(process.env.MAIL_ONE_CLICK === 'on'
				? { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
				: {}),
			'X-Campaign-Id': String(campaign.id)
		}
	});
	if ('messageId' in outcome) {
		await db().$transaction([
			db().mailRecipient.update({
				where: { id: row.id },
				data: {
					state: 'SENT',
					messageId: outcome.messageId,
					sentAt: at,
					lockedAt: null,
					attempts: { increment: 1 },
					reason: ''
				}
			}),
			db().mailAddress.update({
				where: { id: address.id },
				data: {
					lastDeliveredAt: at,
					quality: address.quality === 'UNPROVEN' ? 'VALID' : address.quality
				}
			})
		]);
		return 'sent';
	}
	if (outcome.senderRefused) {
		await db().mailRecipient.update({
			where: { id: row.id },
			data: { state: 'PENDING', lockedAt: null }
		});
		return {
			senderRefused:
				`Le serveur refuse l’expéditeur ${sender.email} : vérifiez son mot de passe dans les réglages, puis reprenez l’envoi. ${outcome.message}`.slice(
					0,
					190
				)
		};
	}
	const attempts = row.attempts + 1;
	if (outcome.permanent) {
		await db().$transaction([
			db().mailRecipient.update({
				where: { id: row.id },
				data: { state: 'FAILED', reason: outcome.message, attempts, lockedAt: null }
			}),
			db().mailAddress.update({
				where: { id: address.id },
				data: {
					status: 'BOUNCED',
					statusReason: outcome.message,
					statusAt: at,
					statusBy: 'serveur'
				}
			})
		]);
		return 'failed';
	}
	if (attempts >= 3) {
		await db().mailRecipient.update({
			where: { id: row.id },
			data: { state: 'FAILED', reason: outcome.message, attempts, lockedAt: null }
		});
		return 'failed';
	}
	await db().mailRecipient.update({
		where: { id: row.id },
		data: {
			state: 'PENDING',
			reason: outcome.message,
			attempts,
			lockedAt: null,
			nextTryAt: new Date(at.getTime() + 30 * 60_000 * attempts)
		}
	});
	return 'skipped';
}

/** A sending pauses by itself when too many messages are refused: the list was probably bad */
async function breaker(campaignId: number, percent: number) {
	const failed = await db().mailRecipient.count({ where: { campaignId, state: 'FAILED' } });
	const sent = await db().mailRecipient.count({ where: { campaignId, state: 'SENT' } });
	const tried = failed + sent;
	if (tried < 20 || percent <= 0) return null;
	const share = (failed / tried) * 100;
	return share > percent
		? `Envoi suspendu : ${Math.round(share)} % des messages sont refusés (limite ${percent} %). Vérifiez les adresses avant de reprendre.`
		: null;
}
