import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { isReminderToken, reminderToken } from '#lib/server/services/push';
import { GET, POST } from '../../src/routes/rappels/soir/+server';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const stored = async () =>
	(await db().pushConfig.findUniqueOrThrow({ where: { id: 1 } })).cronToken;

const call = (handler: typeof GET, url: string, headers: Record<string, string> = {}) =>
	Promise.resolve(
		handler({
			request: new Request(url, { headers }),
			url: new URL(url)
		} as unknown as Parameters<typeof GET>[0])
	).then(
		(response) => response.status,
		(error: { status: number }) => error.status
	);

describe('the secret of the scheduled call', () => {
	it('is not kept in clear in the database', async () => {
		const token = await reminderToken();
		expect(token).toMatch(/^[\w-]{20,}$/);
		expect(await stored()).not.toContain(token);
		expect(await isReminderToken(token)).toBe(true);
		expect(await isReminderToken('autre')).toBe(false);
	});

	it('is still checked when the passphrase is missing, so that the daily call can say so', async () => {
		const token = await reminderToken();
		const passphrase = process.env.BACKUP_PASSPHRASE;
		process.env.BACKUP_PASSPHRASE = 'short';
		try {
			expect(await isReminderToken(token)).toBe(true);
			expect(await isReminderToken('autre')).toBe(false);
		} finally {
			process.env.BACKUP_PASSPHRASE = passphrase;
		}
	});

	it('seals one that an earlier version stored in clear, and keeps it working', async () => {
		await db().pushConfig.update({
			where: { id: 1 },
			data: { cronToken: 'a-token-kept-in-clear' }
		});
		expect(await reminderToken()).toBe('a-token-kept-in-clear');
		expect(await stored()).not.toContain('a-token-kept-in-clear');
		expect(await isReminderToken('a-token-kept-in-clear')).toBe(true);
	});

	it('is read from the Authorization header only, never from the address', async () => {
		const token = await reminderToken();
		const address = 'http://localhost/rappels/soir';
		expect(await call(GET, address)).toBe(403);
		expect(await call(GET, `${address}?jeton=${token}`)).toBe(403);
		expect(await call(GET, address, { authorization: 'Bearer wrong' })).toBe(403);
		expect(await call(GET, address, { authorization: `Bearer ${token}` })).toBe(200);
		expect(await call(POST, address, { authorization: `Bearer ${token}` })).toBe(200);
	});
});
