import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db';
import { legacyAccess } from '#lib/domain/legacy-access';
import { BusinessError } from './errors';

const derive = promisify(scrypt) as (
	password: string,
	salt: Buffer,
	length: number
) => Promise<Buffer>;

export const sessionDurationMs = 12 * 60 * 60 * 1000;
export const minimumPasswordLength = 12;
const maximumFailures = 5;
const lockDurationMs = 15 * 60 * 1000;

export async function hashPassword(password: string) {
	if (password.length < minimumPasswordLength) {
		throw new BusinessError(
			`Le mot de passe doit contenir au moins ${minimumPasswordLength} caractères.`
		);
	}
	const salt = randomBytes(16);
	const key = await derive(password, salt, 64);
	return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string) {
	const [salt, key] = stored.split(':');
	if (!salt || !key) return false;
	const expected = Buffer.from(key, 'hex');
	const actual = await derive(password, Buffer.from(salt, 'hex'), expected.length);
	return timingSafeEqual(actual, expected);
}

// Checked when the account does not exist or has no password yet, so that the answer takes as long
const absentPassword = hashPassword('a password nobody has');

export const digest = (token: string) => createHash('sha256').update(token).digest('hex');

/** Counts the failures: five in a row lock the address for a while */
export async function checkPassword(
	email: string,
	password: string,
	refusal = 'Mot de passe incorrect.'
) {
	const key = email.trim().toLowerCase();
	const attempt = await db().loginAttempt.findUnique({ where: { email: key } });
	if (attempt?.lockedUntil && attempt.lockedUntil > new Date()) {
		throw new BusinessError('Trop de tentatives. Réessayez dans quelques minutes.');
	}
	const user = await db().user.findUnique({ where: { email: key } });
	const absent = await absentPassword;
	const stored = user?.passwordHash.includes(':') ? user.passwordHash : absent;
	const correct = await verifyPassword(password, stored);
	if (!user?.active || !correct || stored === absent) {
		const failures = (attempt?.failures ?? 0) + 1;
		const locked = failures >= maximumFailures;
		const data = {
			failures: locked ? 0 : failures,
			lockedUntil: locked ? new Date(Date.now() + lockDurationMs) : null
		};
		await db().loginAttempt.upsert({
			where: { email: key },
			create: { email: key, ...data },
			update: data
		});
		throw new BusinessError(refusal);
	}
	await db().loginAttempt.deleteMany({ where: { email: key } });
	return user;
}

export async function login(email: string, password: string) {
	const user = await checkPassword(email, password, 'Adresse e-mail ou mot de passe incorrect.');
	const token = randomBytes(32).toString('hex');
	await db().session.create({
		data: {
			tokenHash: digest(token),
			userId: user.id,
			expiresAt: new Date(Date.now() + sessionDurationMs)
		}
	});
	return token;
}

/** The access of an account: as stored, or converted once from the legacy role and permissions */
export async function accessOfAccount(user: {
	id: number;
	role: string;
	permissions: string;
	timeAccess: string;
	access: string | null;
}) {
	if (user.access !== null) return user.access;
	const employee = await db().employee.findUnique({
		where: { userId: user.id },
		select: { id: true }
	});
	const access = legacyAccess({
		role: user.role,
		permissions: user.permissions,
		timeAccess: user.timeAccess,
		hasEmployee: employee !== null
	});
	await db().user.updateMany({ where: { id: user.id, access: null }, data: { access } });
	return access;
}

export async function sessionUser(token: string) {
	const session = await db().session.findUnique({
		where: { tokenHash: digest(token) },
		include: { user: true }
	});
	if (!session || session.expiresAt < new Date() || !session.user.active) return null;
	const { id, email, name, timeAccess } = session.user;
	return { id, email, name, access: await accessOfAccount(session.user), timeAccess };
}

export const logout = (token: string) =>
	db().session.deleteMany({ where: { tokenHash: digest(token) } });
