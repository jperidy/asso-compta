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

describe('user permissions', () => {
	it('stores only the exceptions and gives them to the session', async () => {
		await users.updateUser(userId, 'EDITOR', true, {
			depenses: 'write',
			banque: 'read',
			caisse: 'none'
		});
		const stored = await db().user.findUniqueOrThrow({ where: { id: userId } });
		expect(stored.permissions).toBe('banque:read,caisse:none');
		const session = await sessionUser(await login('saisie@example.org', 'a long enough password'));
		expect(session?.permissions).toBe('banque:read,caisse:none');
		expect(levelForPath(session!.role, session!.permissions, '/caisse/export')).toBe('none');
		expect(levelForPath(session!.role, session!.permissions, '/banque/operations')).toBe('read');
		expect(levelForPath(session!.role, session!.permissions, '/depenses/nouvelle')).toBe('write');
	});

	it('forgets the exceptions that a lower profile makes useless', async () => {
		await users.updateUser(userId, 'VIEWER', true, { banque: 'read', depenses: 'write' });
		const stored = await db().user.findUniqueOrThrow({ where: { id: userId } });
		expect(stored.permissions).toBe('');
	});

	it('gives the accountant profile read access only', async () => {
		await users.updateUser(userId, 'ACCOUNTANT', true, {});
		const session = await db().user.findUniqueOrThrow({ where: { id: userId } });
		expect(session.role).toBe('ACCOUNTANT');
		expect(levelForPath(session.role, session.permissions, '/exports')).toBe('read');
		expect(levelForPath(session.role, session.permissions, '/depenses/nouvelle')).toBe('read');
	});
});
