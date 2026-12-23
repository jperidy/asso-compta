import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { backupIfDue, backupStatus, backupWatch, createBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import { saveMailSettings } from '#lib/server/services/mail';
import { freshDatabase } from './setup';
import { GET } from '../../src/routes/rappels/soir/+server';
import { reminderToken } from '#lib/server/services/push';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const mail = vi.hoisted(() => ({ sent: [] as { to: string; subject: string; text: string }[] }));
vi.mock('nodemailer', () => ({
	createTransport: () => ({
		sendMail: async (message: { to: string; subject: string; text: string }) =>
			void mail.sent.push(message)
	})
}));

let context: Awaited<ReturnType<typeof freshDatabase>>;
// What the host's scheduled task holds: it does not need the passphrase to present it
let token: string;
const goodPassphrase = 'a-test-passphrase-long-enough';
const hour = 3_600_000;

beforeAll(async () => {
	context = await freshDatabase();
	token = await reminderToken();
	await saveMailSettings({
		smtpHost: 'mail',
		smtpPort: 1025,
		smtpSecure: false,
		smtpUser: '',
		smtpFrom: 'compta@example.org',
		password: ''
	});
	await db().user.create({
		data: {
			email: 'reader@example.org',
			name: 'Lecteur',
			passwordHash: 'x:y',
			access: 'depenses:read'
		}
	});
	await db().user.create({
		data: {
			email: 'gone@example.org',
			name: 'Parti',
			passwordHash: 'x:y',
			access: 'administration:write',
			active: false
		}
	});
});
afterAll(() => context.dispose());

const state = (value: Record<string, string | undefined>) =>
	mkdir(join(context.folder, 'backups'), { recursive: true }).then(() =>
		writeFile(join(context.folder, 'backups', 'etat.json'), JSON.stringify(value))
	);

beforeEach(async () => {
	mail.sent.length = 0;
	process.env.BACKUP_PASSPHRASE = goodPassphrase;
	await state({});
});

const breakBackups = () => (process.env.BACKUP_PASSPHRASE = 'short');

describe('an automatic backup that fails', () => {
	it('tells the active administrators, and only them', async () => {
		breakBackups();
		expect(await backupIfDue()).toBe('failed');
		expect(mail.sent.map((message) => message.to)).toEqual(['admin@example.org']);
		expect(mail.sent[0]!.subject).toMatch(/sauvegarde/i);
		expect(mail.sent[0]!.text).toContain('/reglages/sauvegardes');
		expect((await backupStatus()).failedAt).toBeDefined();
	});

	it('does not say anything about the passphrase, nor repeat itself within a day', async () => {
		breakBackups();
		await backupIfDue();
		// An hour later it tries again, and fails again
		await state({
			...(await backupStatus()),
			failedAt: new Date(Date.now() - 2 * hour).toISOString()
		});
		expect(await backupIfDue()).toBe('failed');
		expect(mail.sent).toHaveLength(1);
		expect(mail.sent[0]!.text).not.toContain(goodPassphrase);
		expect(mail.sent[0]!.text).not.toContain('short');
	});

	it('tells again a day later if it is still failing', async () => {
		breakBackups();
		await state({
			failedAt: new Date(Date.now() - 2 * hour).toISOString(),
			alertedAt: new Date(Date.now() - 25 * hour).toISOString()
		});
		await backupIfDue();
		expect(mail.sent).toHaveLength(1);
	});

	it('is only recorded when no e-mail can be sent, and a backup asked for by hand still fails loudly', async () => {
		await db().organization.update({ where: { id: 1 }, data: { smtpHost: '' } });
		breakBackups();
		expect(await backupIfDue()).toBe('failed');
		await expect(createBackup()).rejects.toThrow(/BACKUP_PASSPHRASE/);
		expect(mail.sent).toHaveLength(0);
		await db().organization.update({ where: { id: 1 }, data: { smtpHost: 'mail' } });
	});

	it('is not announced when a backup asked for by hand fails: its error is on the screen', async () => {
		breakBackups();
		await expect(createBackup()).rejects.toThrow();
		expect(mail.sent).toHaveLength(0);
	});
});

describe('watching the backups', () => {
	it('tells when none has succeeded for a day and a half, once a day', async () => {
		await state({ succeededAt: new Date(Date.now() - 40 * hour).toISOString() });
		await backupWatch('https://compta.example.org');
		await backupWatch('https://compta.example.org');
		expect(mail.sent).toHaveLength(1);
		expect(mail.sent[0]!.text).toContain('https://compta.example.org/reglages/sauvegardes');
	});

	it('is quiet when the last backup is recent, or when nothing was ever attempted', async () => {
		await state({ succeededAt: new Date(Date.now() - 20 * hour).toISOString() });
		await backupWatch('https://compta.example.org');
		await state({});
		await backupWatch('https://compta.example.org');
		expect(mail.sent).toHaveLength(0);
	});
});

describe('the scheduled call of the host', () => {
	const call = async () => {
		const url = 'http://localhost/rappels/soir';
		const response = await GET({
			request: new Request(url, { headers: { authorization: `Bearer ${token}` } }),
			url: new URL(url)
		} as unknown as Parameters<typeof GET>[0]);
		return response.json() as Promise<{ backup?: string }>;
	};

	it('makes the backup of the day when nobody visited', async () => {
		expect((await backupStatus()).succeededAt).toBeUndefined();
		expect((await call()).backup).toBe('done');
		expect((await backupStatus()).succeededAt).toBeDefined();
	});

	it('leaves a recent one alone', async () => {
		await state({ succeededAt: new Date().toISOString() });
		expect((await call()).backup).toBe('recent');
	});

	it('reports a failure without failing the reminders', async () => {
		breakBackups();
		expect((await call()).backup).toBe('failed');
		expect(mail.sent).toHaveLength(1);
	});
});

describe('the visits', () => {
	it('still make the backup when it is due', async () => {
		expect(await backupIfDue()).toBe('done');
		expect((await backupStatus()).succeededAt).toBeDefined();
	});
});
