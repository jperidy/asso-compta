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
/** A session left alone this long ends, whatever time it has left */
export const idleDurationMs = 4 * 60 * 60 * 1000;
/** The last use is written at most this often: a write on every page would be a cost for nothing */
const touchEveryMs = 5 * 60 * 1000;
export const minimumPasswordLength = 12;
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

const windowMs = 15 * 60 * 1000;
const hashed = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 40);
// One row per key; the key is hashed so that it fits the column and holds no address in clear
const accountKey = (email: string, client: string) => `a:${hashed(email)}:${hashed(client)}`;
const emailKey = (email: string) => `e:${hashed(email)}`;
const clientKey = (client: string) => `i:${hashed(client)}`;

/** Failures of one account from one address; five lock it for that address only */
const accountLimit = 5;
/** Failures of one account from anywhere, once the address is known: a guess spread over many addresses */
const spreadLimit = 50;
/** Failures of one address over any accounts */
const clientLimit = 30;

/** A visitor address is of use only if it tells visitors apart: unknown or loopback (a proxy on the same host) is left out */
export function clientAddress(event: { getClientAddress(): string }) {
	try {
		const address = event.getClientAddress();
		return /^(::ffff:)?127\.|^::1$/.test(address) ? '' : address;
	} catch {
		return '';
	}
}

// Counters are read, changed and written back: two at once would lose a count, and a burst of
// guesses would all pass before the first failure is written
let counting: Promise<unknown> = Promise.resolve();
const alone = <T>(task: () => Promise<T>): Promise<T> => {
	const run = counting.then(task, task);
	counting = run.catch(() => undefined);
	return run;
};

/** Adds one failure to a key; the limit reached locks it for a while */
async function addFailure(key: string, limit: number, now: Date) {
	const row = await db().loginAttempt.findUnique({ where: { email: key } });
	const recent =
		row?.firstFailureAt !== null &&
		row?.firstFailureAt !== undefined &&
		now.getTime() - row.firstFailureAt.getTime() < windowMs;
	const failures = (recent ? row!.failures : 0) + 1;
	const data =
		failures >= limit
			? { failures: 0, firstFailureAt: null, lockedUntil: new Date(now.getTime() + lockDurationMs) }
			: { failures, firstFailureAt: recent ? row!.firstFailureAt : now, lockedUntil: null };
	await db().loginAttempt.upsert({
		where: { email: key },
		create: { email: key, ...data },
		update: data
	});
}

/** Failures that no longer count, and locks that ended, are not kept */
const forgetOld = (now: Date) =>
	db().loginAttempt.deleteMany({
		where: {
			OR: [
				{ lockedUntil: { lt: now } },
				{ lockedUntil: null, firstFailureAt: null },
				{ lockedUntil: null, firstFailureAt: { lt: new Date(now.getTime() - windowMs) } }
			]
		}
	});

const refused = () => new BusinessError('Trop de tentatives. Réessayez dans quelques minutes.');

/**
 * Takes the attempt into account before the password is looked at, so that attempts made at the same
 * moment are counted too; a right password gives it back.
 */
const reserve = (email: string, client: string, now: Date) =>
	alone(async () => {
		await forgetOld(now);
		const keys = client
			? [accountKey(email, client), emailKey(email), clientKey(client)]
			: [emailKey(email)];
		const locked = await db().loginAttempt.count({
			where: { email: { in: keys }, lockedUntil: { gt: now } }
		});
		if (locked) throw refused();
		if (client) await addFailure(accountKey(email, client), accountLimit, now);
		await addFailure(emailKey(email), client ? spreadLimit : accountLimit, now);
	});

/** The failures of an account are forgotten: a new password, a changed address */
export const forgetFailures = (email: string) =>
	db().loginAttempt.deleteMany({
		where: {
			OR: [
				{ email: emailKey(email.trim().toLowerCase()) },
				{ email: { startsWith: `a:${hashed(email.trim().toLowerCase())}:` } }
			]
		}
	});

/**
 * Counts the failures by account and address, so that nobody can lock an account for its owner from
 * elsewhere. Without a known address the account alone is counted, as it was.
 */
export async function checkPassword(
	email: string,
	password: string,
	refusal = 'Mot de passe incorrect.',
	client = ''
) {
	const key = email.trim().toLowerCase();
	const now = new Date();
	await reserve(key, client, now);
	const user = await db().user.findUnique({ where: { email: key } });
	const absent = await absentPassword;
	const stored = user?.passwordHash.includes(':') ? user.passwordHash : absent;
	const correct = await verifyPassword(password, stored);
	if (!user?.active || !correct || stored === absent) {
		if (client) await alone(() => addFailure(clientKey(client), clientLimit, now));
		throw new BusinessError(refusal);
	}
	await forgetFailures(key);
	return user;
}

export async function login(email: string, password: string, client = '') {
	const user = await checkPassword(
		email,
		password,
		'Adresse e-mail ou mot de passe incorrect.',
		client
	);
	const token = randomBytes(32).toString('hex');
	const now = new Date();
	// Nothing else forgets them: the table would only grow
	await db().session.deleteMany({
		where: {
			OR: [
				{ expiresAt: { lt: now } },
				{ lastSeenAt: { lt: new Date(now.getTime() - idleDurationMs) } }
			]
		}
	});
	await db().userToken.deleteMany({ where: { expiresAt: { lt: now } } });
	await db().session.create({
		data: {
			tokenHash: digest(token),
			userId: user.id,
			expiresAt: new Date(now.getTime() + sessionDurationMs),
			lastSeenAt: now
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

/**
 * `touch` is false for a request that nobody made, such as the counters an open tab asks for by
 * itself: it must not keep a forgotten session alive.
 */
export async function sessionUser(token: string, { touch = true } = {}) {
	const tokenHash = digest(token);
	const session = await db().session.findUnique({ where: { tokenHash }, include: { user: true } });
	const now = Date.now();
	if (!session || session.expiresAt.getTime() < now || !session.user.active) return null;
	const lastSeen = session.lastSeenAt?.getTime() ?? session.expiresAt.getTime() - sessionDurationMs;
	if (now - lastSeen > idleDurationMs) {
		await db().session.deleteMany({ where: { tokenHash } });
		return null;
	}
	if (touch && now - lastSeen > touchEveryMs) {
		await db().session.updateMany({ where: { tokenHash }, data: { lastSeenAt: new Date(now) } });
	}
	const { id, email, name, timeAccess } = session.user;
	return { id, email, name, access: await accessOfAccount(session.user), timeAccess };
}

export const logout = (token: string) =>
	db().session.deleteMany({ where: { tokenHash: digest(token) } });
