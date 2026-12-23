import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { digest, idleDurationMs, login, sessionDurationMs, sessionUser } from '#lib/server/auth';
import { db } from '#lib/server/db';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const minute = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);
const row = (token: string) => db().session.findUnique({ where: { tokenHash: digest(token) } });
const rewind = (token: string, data: { lastSeenAt: Date | null; expiresAt?: Date }) =>
	db().session.update({ where: { tokenHash: digest(token) }, data });

describe('sessions', () => {
	it('start as in use, and are kept while someone works', async () => {
		const token = await login('admin@example.org', 'correct horse battery');
		const first = (await row(token))!.lastSeenAt!;
		expect(Date.now() - first.getTime()).toBeLessThan(minute);
		expect((await sessionUser(token))?.email).toBe('admin@example.org');
		expect((await row(token))!.lastSeenAt!.getTime()).toBe(first.getTime());
	});

	it('record the last use at most every five minutes', async () => {
		const token = await login('admin@example.org', 'correct horse battery');
		await rewind(token, { lastSeenAt: ago(10 * minute) });
		await sessionUser(token);
		expect(Date.now() - (await row(token))!.lastSeenAt!.getTime()).toBeLessThan(minute);
	});

	it('are not kept alive by a request nobody made, such as the counters of an idle tab', async () => {
		const token = await login('admin@example.org', 'correct horse battery');
		const old = ago(10 * minute);
		await rewind(token, { lastSeenAt: old });
		expect((await sessionUser(token, { touch: false }))?.email).toBe('admin@example.org');
		expect((await row(token))!.lastSeenAt!.getTime()).toBe(old.getTime());
	});

	it('end after hours without use, and are forgotten', async () => {
		const token = await login('admin@example.org', 'correct horse battery');
		await rewind(token, { lastSeenAt: ago(idleDurationMs + minute) });
		expect(await sessionUser(token)).toBeNull();
		expect(await row(token)).toBeNull();
	});

	it('end at the latest after their duration, whatever the use', async () => {
		const token = await login('admin@example.org', 'correct horse battery');
		await rewind(token, { lastSeenAt: new Date(), expiresAt: ago(minute) });
		expect(await sessionUser(token)).toBeNull();
	});

	it('of an earlier version, without a last use, count from their start', async () => {
		const recent = await login('admin@example.org', 'correct horse battery');
		await rewind(recent, {
			lastSeenAt: null,
			expiresAt: new Date(Date.now() + sessionDurationMs - minute)
		});
		expect((await sessionUser(recent))?.email).toBe('admin@example.org');
		const old = await login('admin@example.org', 'correct horse battery');
		await rewind(old, {
			lastSeenAt: null,
			expiresAt: new Date(Date.now() + sessionDurationMs - idleDurationMs - minute)
		});
		expect(await sessionUser(old)).toBeNull();
	});
});

describe('the sessions and links nobody can use any more', () => {
	it('are removed at the next login, the others are left', async () => {
		const user = await db().user.findFirstOrThrow();
		const make = (name: string, expiresAt: Date, lastSeenAt: Date | null = new Date()) =>
			db().session.create({ data: { tokenHash: name, userId: user.id, expiresAt, lastSeenAt } });
		await db().session.deleteMany();
		await make('expired', ago(minute));
		await make('idle', new Date(Date.now() + 60 * minute), ago(idleDurationMs + minute));
		await make('alive', new Date(Date.now() + 60 * minute));
		await db().userToken.createMany({
			data: [
				{ tokenHash: 'old-link', userId: user.id, expiresAt: ago(minute) },
				{ tokenHash: 'new-link', userId: user.id, expiresAt: new Date(Date.now() + 60 * minute) }
			]
		});
		await login('admin@example.org', 'correct horse battery');
		const kept = (await db().session.findMany()).map((session) => session.tokenHash);
		expect(kept).toContain('alive');
		expect(kept).not.toContain('expired');
		expect(kept).not.toContain('idle');
		expect((await db().userToken.findMany()).map((token) => token.tokenHash)).toEqual(['new-link']);
	});
});
