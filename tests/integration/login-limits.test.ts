import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clientAddress, forgetFailures, login } from '#lib/server/auth';
import { db } from '#lib/server/db';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());
afterEach(() => db().loginAttempt.deleteMany());

const admin = 'admin@example.org';
const good = 'correct horse battery';
const fail = (email: string, client: string, times: number) =>
	Promise.all(
		Array.from({ length: times }, () =>
			login(email, 'wrong password!', client).catch(() => undefined)
		)
	);

describe('failed logins are counted per address', () => {
	it('locks an account for the address that fails, not for its owner elsewhere', async () => {
		await fail(admin, '203.0.113.9', 5);
		await expect(login(admin, good, '203.0.113.9')).rejects.toThrow(/tentatives/);
		// The person themselves, from another address, is let in
		expect(await login(admin, good, '198.51.100.4')).toMatch(/^\w{64}$/);
	});

	it('locks an address that tries many accounts, whatever the accounts', async () => {
		for (let i = 0; i < 6; i++) await fail(`someone${i}@example.org`, '203.0.113.9', 5);
		await expect(login(admin, good, '203.0.113.9')).rejects.toThrow(/tentatives/);
		expect(await login(admin, good, '198.51.100.4')).toMatch(/^\w{64}$/);
	});

	it('still stops a guess spread over many addresses', async () => {
		for (let i = 0; i < 50; i++) await fail(admin, `192.0.2.${i}`, 1);
		await expect(login(admin, good, '198.51.100.4')).rejects.toThrow(/tentatives/);
	});

	it('forgets the failures once the right password is given', async () => {
		await fail(admin, '203.0.113.9', 4);
		await login(admin, good, '203.0.113.9');
		await fail(admin, '203.0.113.9', 4);
		expect(await login(admin, good, '203.0.113.9')).toMatch(/^\w{64}$/);
	});

	it('does not count failures that are too old', async () => {
		await fail(admin, '203.0.113.9', 4);
		await db().loginAttempt.updateMany({
			data: { firstFailureAt: new Date(Date.now() - 20 * 60_000) }
		});
		await fail(admin, '203.0.113.9', 1);
		expect(await login(admin, good, '203.0.113.9')).toMatch(/^\w{64}$/);
	});

	it('counts by account alone when the address is not known', async () => {
		await fail(admin, '', 5);
		await expect(login(admin, good, '')).rejects.toThrow(/tentatives/);
	});

	it('is lifted by a new password', async () => {
		await fail(admin, '203.0.113.9', 5);
		await forgetFailures(admin);
		expect(await login(admin, good, '203.0.113.9')).toMatch(/^\w{64}$/);
	});

	it('leaves no row behind for failures that expired', async () => {
		await fail(admin, '203.0.113.9', 2);
		await db().loginAttempt.updateMany({
			data: { firstFailureAt: new Date(Date.now() - 20 * 60_000) }
		});
		await fail('other@example.org', '203.0.113.7', 1);
		const rows = await db().loginAttempt.findMany();
		expect(rows.every((row) => row.firstFailureAt!.getTime() > Date.now() - 60_000)).toBe(true);
	});
});

describe('the address of the visitor', () => {
	const event = (address: string | Error) => ({
		getClientAddress: () => {
			if (address instanceof Error) throw address;
			return address;
		}
	});
	it('is kept when it can tell visitors apart', () => {
		expect(clientAddress(event('203.0.113.9'))).toBe('203.0.113.9');
	});
	it('is left out when unknown or when every visitor would share it', () => {
		expect(clientAddress(event(new Error('no address')))).toBe('');
		expect(clientAddress(event('127.0.0.1'))).toBe('');
		expect(clientAddress(event('::1'))).toBe('');
		expect(clientAddress(event('::ffff:127.0.0.1'))).toBe('');
	});
});
