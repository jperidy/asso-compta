import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword, login, sessionUser } from '#lib/server/auth';
import { db } from '#lib/server/db';
import { levelForPath } from '#lib/domain/permissions';
import * as users from '#lib/server/services/users';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let userId: number;

beforeAll(async () => {
	context = await freshDatabase();
	userId = (
		await db().user.create({
			data: {
				email: 'saisie@example.org',
				name: 'Saisie',
				role: 'EDITOR',
				passwordHash: await hashPassword('a long enough password')
			}
		})
	).id;
});
afterAll(() => context.dispose());

describe('user access', () => {
	it('stores the levels by application and gives them to the session', async () => {
		await users.updateUser(userId, true, {
			depenses: 'write',
			tresorerie: 'read',
			caisse: 'limited',
			budget: 'none'
		});
		const stored = await db().user.findUniqueOrThrow({ where: { id: userId } });
		expect(stored.access).toBe('caisse:limited,depenses:write,tresorerie:read');
		const session = await sessionUser(await login('saisie@example.org', 'a long enough password'));
		expect(session?.access).toBe('caisse:limited,depenses:write,tresorerie:read');
		expect(levelForPath(session!.access, '/budget')).toBe('none');
		expect(levelForPath(session!.access, '/banque/operations')).toBe('read');
		expect(levelForPath(session!.access, '/depenses/nouvelle')).toBe('write');
		expect(levelForPath(session!.access, '/comptoir')).toBe('limited');
	});

	it('gives reading where an application has no limited access', async () => {
		await users.updateUser(userId, true, { tresorerie: 'limited', depenses: 'limited' });
		const stored = await db().user.findUniqueOrThrow({ where: { id: userId } });
		expect(stored.access).toBe('depenses:limited,tresorerie:read');
	});

	it('converts the legacy role and permissions once, at the first session', async () => {
		const legacy = await db().user.create({
			data: {
				email: 'ancien@example.org',
				name: 'Ancien',
				role: 'ACCOUNTANT',
				permissions: 'banque:none',
				passwordHash: await hashPassword('a long enough password')
			}
		});
		expect(legacy.access).toBeNull();
		const session = await sessionUser(await login('ancien@example.org', 'a long enough password'));
		expect(levelForPath(session!.access, '/exports')).toBe('read');
		expect(levelForPath(session!.access, '/depenses/nouvelle')).toBe('read');
		expect(levelForPath(session!.access, '/banque')).toBe('none');
		expect((await db().user.findUniqueOrThrow({ where: { id: legacy.id } })).access).toBe(
			session!.access
		);
	});
});
