import { createHash, randomBytes } from 'node:crypto';
import { serializeAccess } from '#lib/domain/permissions';
import { accessOfAccount, digest as sessionDigest, hashPassword, verifyPassword } from '../auth';
import { db } from '../db';
import { BusinessError } from '../errors';
import { isMailConfigured, sendMail } from './mail';

const hour = 60 * 60 * 1000;
export const linkLifetimes = { invitation: 7 * 24 * hour, reset: hour };
const resendDelay = 2 * 60 * 1000;

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export async function listUsers() {
	const users = await db().user.findMany({ orderBy: { name: 'asc' } });
	return Promise.all(
		users.map(async (user) => ({
			id: user.id,
			name: user.name,
			email: user.email,
			access: await accessOfAccount(user),
			active: user.active,
			pending: !user.passwordHash
		}))
	);
}

const messages = {
	invitation: {
		subject: 'Votre accès à la gestion de l’association',
		intro: 'Un compte a été créé pour vous. Choisissez votre mot de passe :',
		validity: 'Ce lien est valable 7 jours.'
	},
	reset: {
		subject: 'Réinitialisation de votre mot de passe',
		intro: 'Pour choisir un nouveau mot de passe, ouvrez ce lien :',
		validity:
			'Ce lien est valable 1 heure. Si vous n’êtes pas à l’origine de la demande, ignorez ce message.'
	}
};

async function issueToken(userId: number, kind: keyof typeof messages) {
	const token = randomBytes(32).toString('hex');
	await db().userToken.deleteMany({ where: { userId } });
	await db().userToken.create({
		data: {
			tokenHash: digest(token),
			userId,
			expiresAt: new Date(Date.now() + linkLifetimes[kind])
		}
	});
	return token;
}

export async function sendPasswordLink(
	userId: number,
	kind: keyof typeof messages,
	origin: string
) {
	const user = await db().user.findUniqueOrThrow({ where: { id: userId } });
	const token = await issueToken(userId, kind);
	const { subject, intro, validity } = messages[kind];
	await sendMail(
		user.email,
		subject,
		`Bonjour ${user.name},\n\n${intro}\n${origin}/mot-de-passe/${token}\n\n${validity}\n`
	);
}

export async function inviteUser(
	input: { name: string; email: string; access: Record<string, string> },
	origin: string
) {
	if (!(await isMailConfigured())) {
		throw new BusinessError('Configurez d’abord l’envoi d’e-mails.');
	}
	const email = input.email.trim().toLowerCase();
	if (await db().user.findUnique({ where: { email } })) {
		throw new BusinessError('Cette adresse est déjà utilisée.');
	}
	const user = await db().user.create({
		data: { name: input.name, email, access: serializeAccess(input.access) }
	});
	await sendPasswordLink(user.id, 'invitation', origin);
}

/** Without a mail server: the account is created and the link is handed to the administrator */
export async function inviteByLink(
	input: { name: string; email: string; access: Record<string, string> },
	origin: string
) {
	const email = input.email.trim().toLowerCase();
	if (await db().user.findUnique({ where: { email } })) {
		throw new BusinessError('Cette adresse est déjà utilisée.');
	}
	const user = await db().user.create({
		data: { name: input.name, email, access: serializeAccess(input.access) }
	});
	return `${origin}/mot-de-passe/${await issueToken(user.id, 'invitation')}`;
}

export async function requestPasswordReset(email: string, origin: string) {
	const user = await db().user.findUnique({
		where: { email: email.trim().toLowerCase() },
		include: { tokens: true }
	});
	if (!user?.active || !(await isMailConfigured())) return;
	const latest = Date.now() + linkLifetimes.reset - resendDelay;
	const justSent = user.tokens.some(
		(t) => t.expiresAt.getTime() > latest && t.expiresAt.getTime() <= latest + resendDelay
	);
	if (!justSent) await sendPasswordLink(user.id, 'reset', origin);
}

export async function tokenUser(token: string) {
	const found = await db().userToken.findUnique({
		where: { tokenHash: digest(token) },
		include: { user: true }
	});
	if (!found || found.expiresAt < new Date() || !found.user.active) return null;
	const { id, name, email } = found.user;
	return { id, name, email };
}

export async function choosePassword(token: string, password: string) {
	const user = await tokenUser(token);
	if (!user) throw new BusinessError('Ce lien n’est plus valable. Demandez-en un nouveau.');
	const passwordHash = await hashPassword(password);
	await db().$transaction([
		db().user.update({ where: { id: user.id }, data: { passwordHash } }),
		db().userToken.deleteMany({ where: { userId: user.id } }),
		db().session.deleteMany({ where: { userId: user.id } }),
		db().loginAttempt.deleteMany({ where: { email: user.email } })
	]);
	return user;
}

export async function updateUser(id: number, active: boolean, chosen: Record<string, string>) {
	const access = serializeAccess(chosen);
	if (!access.includes('administration:write') || !active) {
		const others = await db().user.findMany({
			where: { active: true, passwordHash: { not: '' }, NOT: { id } }
		});
		const administrators = await Promise.all(others.map((other) => accessOfAccount(other)));
		if (!administrators.some((value) => value.includes('administration:write'))) {
			throw new BusinessError('Il faut conserver au moins un administrateur actif.');
		}
	}
	await db().user.update({ where: { id }, data: { active, access } });
	if (!active) {
		await db().session.deleteMany({ where: { userId: id } });
		await db().userToken.deleteMany({ where: { userId: id } });
	}
}

export const getProfile = (id: number) =>
	db().user.findUniqueOrThrow({ where: { id }, select: { name: true, email: true } });

/** The address receives the reset links: changing it takes the password, as taking the account would */
export async function updateProfile(
	id: number,
	input: { name: string; email: string; currentPassword?: string }
) {
	const email = input.email.trim().toLowerCase();
	const user = await db().user.findUniqueOrThrow({ where: { id } });
	if (email !== user.email) {
		if (
			!input.currentPassword ||
			!(await verifyPassword(input.currentPassword, user.passwordHash))
		) {
			throw new BusinessError('Pour changer d’adresse, indiquez votre mot de passe actuel.');
		}
		const other = await db().user.findUnique({ where: { email } });
		if (other) throw new BusinessError('Cette adresse est déjà utilisée.');
	}
	try {
		await db().user.update({ where: { id }, data: { name: input.name.trim(), email } });
	} catch (error) {
		// Another change took the address between the check and the update
		if ((error as { code?: string }).code === 'P2002') {
			throw new BusinessError('Cette adresse est déjà utilisée.');
		}
		throw error;
	}
	if (email !== user.email) await db().loginAttempt.deleteMany({ where: { email: user.email } });
}

export async function changeOwnPassword(
	id: number,
	currentPassword: string,
	newPassword: string,
	sessionToken: string | undefined
) {
	const user = await db().user.findUniqueOrThrow({ where: { id } });
	if (!(await verifyPassword(currentPassword, user.passwordHash))) {
		throw new BusinessError('Le mot de passe actuel est incorrect.');
	}
	const passwordHash = await hashPassword(newPassword);
	await db().$transaction([
		db().user.update({ where: { id }, data: { passwordHash } }),
		db().userToken.deleteMany({ where: { userId: id } }),
		db().session.deleteMany({
			where: {
				userId: id,
				...(sessionToken ? { NOT: { tokenHash: sessionDigest(sessionToken) } } : {})
			}
		})
	]);
}
