import { db } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export interface SenderInput {
	name: string;
	email: string;
	replyTo: string;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const listSenders = () =>
	db().mailSender.findMany({ orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] });

export async function getSender(id: number) {
	const sender = await db().mailSender.findUnique({ where: { id } });
	if (!sender) throw new BusinessError('Adresse d’expédition introuvable.');
	return sender;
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

export async function createSender(input: SenderInput) {
	const data = check(input);
	try {
		return await db().$transaction(async (tx) => {
			const first = (await tx.mailSender.count()) === 0;
			const sender = await tx.mailSender.create({ data: { ...data, isDefault: first } });
			await recordActivity(tx, {
				action: `Adresse d’expédition ajoutée : ${data.email}`,
				entityType: 'MailSender',
				entityId: sender.id
			});
			return sender;
		});
	} catch (error) {
		if (taken(error)) throw new BusinessError('Cette adresse d’expédition existe déjà.');
		throw error;
	}
}

export async function updateSender(id: number, input: SenderInput) {
	await getSender(id);
	const data = check(input);
	try {
		await db().$transaction(async (tx) => {
			await tx.mailSender.update({ where: { id }, data });
			await recordActivity(tx, {
				action: `Adresse d’expédition modifiée : ${data.email}`,
				entityType: 'MailSender',
				entityId: id
			});
		});
	} catch (error) {
		if (taken(error)) throw new BusinessError('Cette adresse d’expédition existe déjà.');
		throw error;
	}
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
