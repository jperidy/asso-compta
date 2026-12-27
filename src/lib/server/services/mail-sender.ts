import { db } from '../db';
import { BusinessError } from '../errors';
import { levelOnApp } from '#lib/domain/permissions';
import { seal } from '../secrets';
import { recordActivity } from './activity';
import { checkMailbox } from './mail';

export interface SenderInput {
	name: string;
	email: string;
	replyTo: string;
	/** Of the mailbox itself; empty keeps the one saved */
	password?: string;
	/** Back to the account of the e-mail settings */
	forgetPassword?: boolean;
	/** Only `userIds` may write from it; both are left alone when absent */
	restricted?: boolean;
	userIds?: number[];
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const order = [{ isDefault: 'desc' as const }, { name: 'asc' as const }];

/** With who may use each and whether its password is known, never the password */
export async function listSenders() {
	const senders = await db().mailSender.findMany({
		orderBy: order,
		omit: { smtpPassword: false },
		include: { users: { select: { user: { select: { id: true, name: true } } } } }
	});
	return senders.map(({ smtpPassword, users, ...sender }) => ({
		...sender,
		hasPassword: Boolean(smtpPassword),
		users: users.map(({ user }) => user).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
	}));
}

export async function getSender(id: number) {
	const sender = (await listSenders()).find((s) => s.id === id);
	if (!sender) throw new BusinessError('Adresse d’expédition introuvable.');
	return sender;
}

/** The people a right on an address means something for: those who can send messages */
export async function possibleUsers() {
	const users = await db().user.findMany({
		where: { active: true },
		select: { id: true, name: true, email: true, access: true },
		orderBy: { name: 'asc' }
	});
	return users
		.filter((user) => levelOnApp(user.access, 'communication') === 'write')
		.map(({ id, name, email }) => ({ id, name, email }));
}

/** The addresses this person may write from */
export const sendersFor = (userId: number) =>
	db().mailSender.findMany({
		where: { OR: [{ restricted: false }, { users: { some: { userId } } }] },
		orderBy: order
	});

/** The choice offered to this person for a message; the address it already has stays in the list */
export async function senderChoices(userId: number, current: number | null) {
	const [usable, all] = [
		await sendersFor(userId),
		await db().mailSender.findMany({ orderBy: order })
	];
	const proposed = usable.find((s) => s.isDefault) ?? usable[0] ?? all[0];
	const senderId = current ?? proposed?.id ?? 0;
	return {
		senders: all
			.filter((s) => s.id === senderId || usable.some((u) => u.id === s.id))
			.map(({ id, name, email }) => ({ id, name, email })),
		senderId,
		allowed: !senderId || usable.some((s) => s.id === senderId)
	};
}

/** Why this person may not write from the address a message uses, or null */
export async function senderRefusal(userId: number, senderId: number | null) {
	const sender = await senderOf(senderId);
	if (!sender.id || (await sendersFor(userId)).some((s) => s.id === sender.id)) return null;
	return `Vous n’avez pas le droit d’écrire avec l’adresse ${sender.email} : choisissez un autre expéditeur, ou demandez ce droit à un administrateur.`;
}

export async function requireSender(userId: number, senderId: number | null) {
	const refusal = await senderRefusal(userId, senderId);
	if (refusal) throw new BusinessError(refusal);
}

function check(input: SenderInput) {
	const clean = {
		name: input.name.replace(/\s+/g, ' ').trim(),
		email: input.email.trim().toLowerCase(),
		replyTo: input.replyTo.trim().toLowerCase()
	};
	if (!clean.name) throw new BusinessError('Indiquez le nom affiché de l’expéditeur.');
	if (clean.name.length > 100) throw new BusinessError('Le nom affiché est trop long.');
	if (!emailPattern.test(clean.email))
		throw new BusinessError('L’adresse d’expédition n’est pas valide.');
	if (clean.replyTo && !emailPattern.test(clean.replyTo))
		throw new BusinessError('L’adresse de réponse n’est pas valide.');
	return clean;
}

const taken = (error: unknown) => (error as { code?: string }).code === 'P2002';

async function rights(input: SenderInput) {
	if (input.restricted === undefined) return null;
	if (!input.restricted) return { restricted: false, userIds: [], names: 'tout le monde' };
	const chosen = (await possibleUsers()).filter((user) => input.userIds?.includes(user.id));
	if (!chosen.length)
		throw new BusinessError('Cochez au moins une personne qui peut utiliser cette adresse.');
	return {
		restricted: true,
		userIds: chosen.map((user) => user.id),
		names: chosen.map((user) => user.name).join(', ')
	};
}

const detailOf = (allowed: Awaited<ReturnType<typeof rights>>, password: string) =>
	[allowed && `Utilisable par : ${allowed.names}`, password]
		.filter(Boolean)
		.join('. ')
		.slice(0, 900);

/** `checked`: the server accepted the password just given; null when none was */
export async function createSender(input: SenderInput) {
	const data = check(input);
	const allowed = await rights(input);
	const checked = input.password ? await checkMailbox(data.email, input.password) : null;
	const smtpPassword = input.password ? seal(input.password) : '';
	try {
		return await db().$transaction(async (tx) => {
			const first = (await tx.mailSender.count()) === 0;
			const sender = await tx.mailSender.create({
				data: {
					...data,
					smtpPassword,
					isDefault: first,
					restricted: allowed?.restricted ?? false,
					users: { create: (allowed?.userIds ?? []).map((userId) => ({ userId })) }
				}
			});
			await recordActivity(tx, {
				action: `Adresse d’expédition ajoutée : ${data.email}`,
				entityType: 'MailSender',
				entityId: sender.id,
				detail: detailOf(allowed, smtpPassword && 'Mot de passe enregistré')
			});
			return { ...sender, checked };
		});
	} catch (error) {
		if (taken(error)) throw new BusinessError('Cette adresse d’expédition existe déjà.');
		throw error;
	}
}

export async function updateSender(id: number, input: SenderInput) {
	const current = await getSender(id);
	const data = check(input);
	const forget = Boolean(input.forgetPassword);
	if (forget && input.password)
		throw new BusinessError('Saisissez un nouveau mot de passe ou oubliez l’ancien, pas les deux.');
	// The address is the login: the saved password belongs to the former one
	if (current.hasPassword && data.email !== current.email && !input.password && !forget)
		throw new BusinessError(
			'L’adresse change : saisissez le mot de passe de la nouvelle, ou cochez « Oublier le mot de passe enregistré ».'
		);
	const allowed = await rights(input);
	const checked = input.password ? await checkMailbox(data.email, input.password) : null;
	const smtpPassword = forget ? '' : input.password ? seal(input.password) : undefined;
	try {
		await db().$transaction(async (tx) => {
			await tx.mailSender.update({
				where: { id },
				data: {
					...data,
					smtpPassword,
					...(allowed && {
						restricted: allowed.restricted,
						users: { deleteMany: {}, create: allowed.userIds.map((userId) => ({ userId })) }
					})
				}
			});
			await recordActivity(tx, {
				action: `Adresse d’expédition modifiée : ${data.email}`,
				entityType: 'MailSender',
				entityId: id,
				detail: detailOf(
					allowed,
					forget ? 'Mot de passe oublié' : input.password ? 'Mot de passe changé' : ''
				)
			});
		});
	} catch (error) {
		if (taken(error)) throw new BusinessError('Cette adresse d’expédition existe déjà.');
		throw error;
	}
	return { checked };
}

export async function makeDefaultSender(id: number) {
	await getSender(id);
	await db().$transaction(async (tx) => {
		await tx.mailSender.updateMany({ data: { isDefault: false } });
		await tx.mailSender.update({ where: { id }, data: { isDefault: true } });
		await recordActivity(tx, {
			action: 'Adresse d’expédition par défaut changée',
			entityType: 'MailSender',
			entityId: id
		});
	});
}

export async function deleteSender(id: number) {
	const sender = await getSender(id);
	if (sender.isDefault && (await db().mailSender.count()) > 1)
		throw new BusinessError('Choisissez une autre adresse par défaut avant de supprimer celle-ci.');
	await db().$transaction(async (tx) => {
		await tx.mailSender.delete({ where: { id } });
		await recordActivity(tx, {
			action: `Adresse d’expédition supprimée : ${sender.email}`,
			entityType: 'MailSender',
			entityId: id
		});
	});
}

export interface ResolvedSender {
	id: number | null;
	name: string;
	email: string;
	replyTo: string;
}

/** The address a message leaves from: the one chosen, else the default, else the one of the e-mail settings */
export async function senderOf(senderId: number | null, client = db()): Promise<ResolvedSender> {
	const org = await client.organization.findUniqueOrThrow({ where: { id: 1 } });
	const fallbackReply = org.mailReplyTo || org.email || '';
	const chosen = senderId ? await client.mailSender.findUnique({ where: { id: senderId } }) : null;
	const sender = chosen ?? (await client.mailSender.findFirst({ where: { isDefault: true } }));
	if (sender)
		return {
			id: sender.id,
			name: sender.name,
			email: sender.email,
			replyTo: sender.replyTo || fallbackReply
		};
	return { id: null, name: org.name, email: org.smtpFrom ?? '', replyTo: fallbackReply };
}
