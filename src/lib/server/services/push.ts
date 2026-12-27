import {
	createHash,
	createPrivateKey,
	generateKeyPairSync,
	randomBytes,
	sign,
	timingSafeEqual
} from 'node:crypto';
import { db } from '../db';
import { seal, unseal } from '../secrets';
import { employeesToRemind } from './worktime';

const base64url = (value: Buffer | string) => Buffer.from(value).toString('base64url');

// The secret of the scheduled call is kept as `v2:<digest>:<sealed>`: the digest checks a call without
// the passphrase (a missing one must not stop the daily call that tells it), the sealed copy is for the
// page that shows it. An earlier version kept it in clear, and it is converted when first read.
const tokenDigest = (token: string) => createHash('sha256').update(token).digest('hex');
const keepToken = (token: string) => `v2:${tokenDigest(token)}:${seal(token)}`;
const isKept = (stored: string) => stored.startsWith('v2:');

export async function config() {
	const found = await db().pushConfig.findUnique({ where: { id: 1 } });
	if (found) return found;
	const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
	const point = publicKey.export({ format: 'jwk' });
	const raw = Buffer.concat([
		Buffer.from([4]),
		Buffer.from(point.x!, 'base64url'),
		Buffer.from(point.y!, 'base64url')
	]);
	return db().pushConfig.upsert({
		where: { id: 1 },
		update: {},
		create: {
			id: 1,
			publicKey: base64url(raw),
			privateKey: seal(JSON.stringify(privateKey.export({ format: 'jwk' }))),
			cronToken: keepToken(randomBytes(24).toString('base64url'))
		}
	});
}

/** What the browser needs to subscribe: the public key of this server */
export const pushPublicKey = async () => (await config()).publicKey;

/** The secret that the scheduled call presents; shown to the administrators only */
export async function reminderToken() {
	const { cronToken } = await config();
	if (isKept(cronToken)) return unseal(cronToken.split(':').slice(2).join(':'));
	// Stored in clear by an earlier version: kept properly now, and still returned if that cannot be done
	try {
		await db().pushConfig.update({ where: { id: 1 }, data: { cronToken: keepToken(cronToken) } });
	} catch (error) {
		console.error('The secret of the scheduled call could not be sealed', error);
	}
	return cronToken;
}

export async function isReminderToken(candidate: string) {
	const found = await db().pushConfig.findUnique({ where: { id: 1 } });
	if (!found) return false;
	const [expected, given] = isKept(found.cronToken)
		? [found.cronToken.split(':')[1]!, tokenDigest(candidate)]
		: [found.cronToken, candidate];
	return (
		Buffer.byteLength(given) === Buffer.byteLength(expected) &&
		timingSafeEqual(Buffer.from(given), Buffer.from(expected))
	);
}

/** Authorisation header of a push request (RFC 8292); `contact` is a URL that identifies this server */
export async function vapidHeader(endpoint: string, contact: string, now = Date.now()) {
	const { publicKey, privateKey } = await config();
	const claims = {
		aud: new URL(endpoint).origin,
		exp: Math.floor(now / 1000) + 12 * 3600,
		sub: contact
	};
	const unsigned = `${base64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${base64url(JSON.stringify(claims))}`;
	const key = createPrivateKey({ key: JSON.parse(unseal(privateKey)), format: 'jwk' });
	const signature = sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' });
	return `vapid t=${unsigned}.${base64url(signature)}, k=${publicKey}`;
}

const pushUrl = (endpoint: string) => {
	const url = new URL(endpoint);
	if (url.protocol !== 'https:') throw new Error('Adresse de notification invalide.');
	return url;
};

export async function subscribe(employeeId: number, endpoint: string) {
	pushUrl(endpoint);
	await db().pushSubscription.upsert({
		where: { endpoint },
		update: { employeeId },
		create: { employeeId, endpoint }
	});
}

export const unsubscribe = (employeeId: number, endpoint: string) =>
	db().pushSubscription.deleteMany({ where: { employeeId, endpoint } });

export const subscriptionCount = (employeeId: number) =>
	db().pushSubscription.count({ where: { employeeId } });

/** Wakes the service worker of one device, with no content: the worker knows what to show */
export async function sendPush(endpoint: string, contact: string) {
	const answer = await fetch(pushUrl(endpoint), {
		method: 'POST',
		headers: {
			authorization: await vapidHeader(endpoint, contact),
			ttl: '7200',
			urgency: 'normal',
			'content-length': '0'
		},
		signal: AbortSignal.timeout(10_000)
	});
	// The device unsubscribed or the subscription expired: forget it
	if (answer.status === 404 || answer.status === 410) {
		await db().pushSubscription.deleteMany({ where: { endpoint } });
	}
	return answer.status;
}

/** The week whose summaries all left, and the note that they did */
export const summaryWeekDone = async () => (await config()).lastSummaryWeek;
export const markSummaryWeek = (week: string) =>
	db().pushConfig.update({ where: { id: 1 }, data: { lastSummaryWeek: week } });

/** Sends the evening reminders of a day, once: a second call the same day sends nothing */
export async function sendEveningReminders(date: string, contact: string) {
	const current = await config();
	if (current.lastRunDay === date) return { sent: 0, failed: 0, already: true };
	// Claimed first, so that two calls at the same time cannot both send
	const claimed = await db().pushConfig.updateMany({
		where: { id: 1, NOT: { lastRunDay: date } },
		data: { lastRunDay: date }
	});
	if (!claimed.count) return { sent: 0, failed: 0, already: true };
	let sent = 0;
	let failed = 0;
	for (const person of await employeesToRemind(date)) {
		const devices = await db().pushSubscription.findMany({
			where: { employeeId: person.employeeId }
		});
		for (const device of devices) {
			try {
				const status = await sendPush(device.endpoint, contact);
				if (status >= 200 && status < 300) sent++;
				else failed++;
			} catch {
				failed++;
			}
		}
	}
	return { sent, failed, already: false };
}
