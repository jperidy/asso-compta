import { isAdmin } from '#lib/domain/permissions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { canEstimateCosts, requiredAccess } from '#lib/server/access';
import { login, logout, sessionUser, verifyPassword } from '#lib/server/auth';
import {
	backupIfDue,
	backupStatus,
	createBackup,
	listBackups,
	readBackup,
	restoreBackup
} from '#lib/server/backup';
import { forgetLatestRelease, isNewer, latestRelease } from '#lib/server/updates';
import { decrypt, encrypt } from '#lib/server/crypto';
import { db } from '#lib/server/db';
import * as directory from '#lib/server/services/directory';
import * as users from '#lib/server/services/users';
import { completeSetup, isSetupComplete, organizationView } from '#lib/server/organization';
import * as organizationForm from '#lib/server/organization-form';
import { isMailConfigured, saveMailSettings } from '#lib/server/services/mail';
import { s3 } from '#lib/server/storage/s3';
import { install } from '#lib/server/setup';
import { googleDrive } from '#lib/server/storage/google-drive';
import { localStorage } from '#lib/server/storage';
import { freshDatabase } from './setup';
import { actions as settingsPage } from '../../src/routes/reglages/+page.server';

const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[], transport: vi.fn() }));
vi.mock('nodemailer', () => ({
	createTransport: (options: unknown) => {
		mail.transport(options);
		return {
			sendMail: async (message: { to: string; text: string }) => void mail.sent.push(message)
		};
	}
}));

const form = (entries: Record<string, string>) => {
	const data = new FormData();
	for (const [key, value] of Object.entries(entries)) data.set(key, value);
	return data;
};
const lastToken = () => /mot-de-passe\/(\w+)/.exec(mail.sent.at(-1)!.text)![1]!;
const settings = {
	smtpHost: 'mail',
	smtpPort: 1025,
	smtpSecure: false,
	smtpUser: 'robot',
	smtpFrom: 'compta@example.org',
	password: 'smtp-secret'
};

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

describe('authentication', () => {
	it('opens and closes sessions', async () => {
		const token = await login('Admin@example.org', 'correct horse battery');
		expect(isAdmin(await sessionUser(token))).toBe(true);
		await logout(token);
		expect(await sessionUser(token)).toBeNull();
		expect(await verifyPassword('x', 'broken')).toBe(false);
	});

	it('locks after repeated failures', async () => {
		for (let i = 0; i < 5; i++) {
			await expect(login('admin@example.org', 'wrong')).rejects.toThrow(/incorrect/);
		}
		await expect(login('admin@example.org', 'correct horse battery')).rejects.toThrow(/tentatives/);
		await db().loginAttempt.deleteMany();
	});

	it('maps paths to access levels', () => {
		expect(requiredAccess('/connexion', 'POST')).toBe('public');
		expect(requiredAccess('/reglages/sauvegardes', 'GET')).toBe('admin');
		expect(requiredAccess('/depenses', 'GET')).toBe('read');
		expect(requiredAccess('/depenses/1', 'POST')).toBe('write');
		for (const path of [
			'/inventaire/nouveau',
			'/inventaire/factures',
			'/inventaire/3/modifier',
			'/inventaire/ensembles/nouveau',
			'/inventaire/affectations/nouvelle',
			'/inventaire/affectations/3/modifier',
			'/inventaire/affectations/3/repartition',
			'/inventaire/ensembles/3/modifier',
			'/inventaire/ensembles/3/membres',
			'/inventaire/classement/parc/nouvelle',
			'/inventaire/3/journal/9',
			'/depenses/3/paiement',
			'/depenses/3/ventilation',
			'/depenses/3/abandon',
			'/conventions/3/solder',
			'/ventes/3/reglement',
			'/budget/financeurs/nouveau',
			'/operations/recette'
		]) {
			expect(requiredAccess(path, 'GET')).toBe('write');
		}
		expect(requiredAccess('/inventaire/3', 'GET')).toBe('read');
		for (const path of ['/reglages/axe', '/reglages/verrouillage', '/reglages/ouverture']) {
			expect(requiredAccess(path, 'POST')).toBe('admin');
		}
		expect(
			[
				{ access: 'ventes:write' },
				{ access: 'ventes:limited' },
				{ access: 'ventes:read' },
				null
			].map((user) => canEstimateCosts(user))
		).toEqual([true, false, false, false]);
	});

	it('cannot be installed twice', async () => {
		await expect(
			install({ organizationName: 'x', userName: 'x', email: 'x@x.fr', password: 'x'.repeat(12) })
		).rejects.toThrow(/déjà/);
	});
});

describe('invitations and passwords', () => {
	const origin = 'http://localhost';

	it('refuses to invite while e-mail is not configured', async () => {
		expect(await isMailConfigured()).toBe(false);
		await expect(
			users.inviteUser({ name: 'a', email: 'a@b.fr', access: { depenses: 'read' } }, origin)
		).rejects.toThrow(/Configurez/);
	});

	it('invites, lets the person choose a password, then resets it', async () => {
		await saveMailSettings(settings);
		await saveMailSettings({ ...settings, password: '' });
		expect(await organizationView()).not.toHaveProperty('smtpPassword');
		await users.inviteUser({ name: 'Ana', email: 'A@b.fr', access: { depenses: 'read' } }, origin);
		expect(mail.transport).toHaveBeenLastCalledWith(
			expect.objectContaining({ auth: { user: 'robot', pass: 'smtp-secret' } })
		);
		await expect(login('a@b.fr', '')).rejects.toThrow(/incorrect/);
		const token = lastToken();
		expect(await users.tokenUser(token)).toMatchObject({ email: 'a@b.fr' });
		await expect(users.choosePassword(token, 'short')).rejects.toThrow(/12/);
		await users.choosePassword(token, 'first long password');
		await expect(users.choosePassword(token, 'another password!')).rejects.toThrow(/valable/);
		const session = await login('a@b.fr', 'first long password');

		const before = mail.sent.length;
		await users.requestPasswordReset('nobody@b.fr', origin);
		await users.requestPasswordReset('a@b.fr', origin);
		await users.requestPasswordReset('a@b.fr', origin);
		expect(mail.sent).toHaveLength(before + 1);
		await users.choosePassword(lastToken(), 'second long password');
		expect(await sessionUser(session)).toBeNull();
	});

	it('expires links and keeps one active administrator', async () => {
		await users.inviteUser(
			{ name: 'Bo', email: 'bo@b.fr', access: { administration: 'write' } },
			origin
		);
		await db().userToken.updateMany({ data: { expiresAt: new Date(0) } });
		expect(await users.tokenUser(lastToken())).toBeNull();
		const admin = (await users.listUsers()).find((u) => u.email === 'admin@example.org')!;
		await expect(users.updateUser(admin.id, true, { depenses: 'read' })).rejects.toThrow(
			/administrateur/
		);
		await expect(
			users.inviteUser({ name: 'x', email: admin.email, access: { depenses: 'read' } }, origin)
		).rejects.toThrow(/utilisée/);
		const pending = (await users.listUsers()).find((u) => u.email === 'bo@b.fr')!;
		expect(pending.pending).toBe(true);
		await users.updateUser(pending.id, false, { depenses: 'write' });
	});
});

describe('own profile', () => {
	it('changes name and address, and lets every role reach the page', async () => {
		expect(requiredAccess('/profil', 'POST')).toBe('read');
		const admin = (await users.listUsers()).find((u) => u.email === 'admin@example.org')!;
		await users.updateProfile(admin.id, { name: ' Alex ', email: 'admin@example.org' });
		expect((await users.getProfile(admin.id)).name).toBe('Alex');
		await expect(
			users.updateProfile(admin.id, { name: 'Alex', email: 'Alex@Example.org' })
		).rejects.toThrow(/mot de passe/);
		await expect(
			users.updateProfile(admin.id, {
				name: 'Alex',
				email: 'Alex@Example.org',
				currentPassword: 'wrong'
			})
		).rejects.toThrow(/mot de passe/);
		await users.updateProfile(admin.id, {
			name: 'Alex',
			email: 'Alex@Example.org',
			currentPassword: 'correct horse battery'
		});
		expect(await users.getProfile(admin.id)).toEqual({ name: 'Alex', email: 'alex@example.org' });
		const other = (await users.listUsers()).find((u) => u.email === 'bo@b.fr')!;
		await expect(
			users.updateProfile(other.id, { name: 'Bo', email: 'alex@example.org' })
		).rejects.toThrow(/mot de passe|utilisée/);
		await users.updateProfile(admin.id, {
			name: 'Admin',
			email: 'admin@example.org',
			currentPassword: 'correct horse battery'
		});
	});

	it('asks for the current password and closes the other sessions', async () => {
		const admin = (await users.listUsers()).find((u) => u.email === 'admin@example.org')!;
		const here = await login('admin@example.org', 'correct horse battery');
		const elsewhere = await login('admin@example.org', 'correct horse battery');
		await expect(
			users.changeOwnPassword(admin.id, 'wrong', 'a new long password', here)
		).rejects.toThrow(/actuel/);
		await expect(
			users.changeOwnPassword(admin.id, 'correct horse battery', 'short', here)
		).rejects.toThrow(/12/);
		await users.changeOwnPassword(admin.id, 'correct horse battery', 'a new long password', here);
		expect(await sessionUser(here)).not.toBeNull();
		expect(await sessionUser(elsewhere)).toBeNull();
		await expect(login('admin@example.org', 'correct horse battery')).rejects.toThrow(/incorrect/);
		await users.changeOwnPassword(admin.id, 'a new long password', 'correct horse battery', here);
	});
});

describe('organisation setup', () => {
	it('requires the mandatory fields and records completion', async () => {
		await expect(organizationForm.saveIdentity(form({ name: 'A' }))).rejects.toThrow();
		await organizationForm.saveIdentity(
			form({ name: 'Asso', address: '1 rue', zipCode: '29000', city: 'X', email: 'a@b.fr' })
		);
		await organizationForm.saveDocuments(
			form({
				vatMention: 'TVA',
				paymentTerms: 'Comptant',
				quoteValidityDays: '30',
				paymentDelayDays: '30',
				fiscalYearStartMonth: '1'
			})
		);
		await organizationForm.saveNumbering(form({ kind: 'INVOICE', year: '2027', next: '13' }));
		await expect(organizationForm.saveLogo(form({}))).rejects.toThrow(/1 Mo/);
		expect(await isSetupComplete()).toBe(false);
		await completeSetup();
		expect(await isSetupComplete()).toBe(true);
		await organizationForm.testMail('a@b.fr');
		await db().organization.update({
			where: { id: 1 },
			data: { name: 'Association de démonstration' }
		});
	});
});

describe('settings', () => {
	it('adds sub-accounts and protects used ones', async () => {
		await directory.addAccount('60614', 'Carburant des bateaux');
		await expect(directory.addAccount('60614', 'x')).rejects.toThrow(/existe/);
		await expect(directory.addAccount('9', 'x')).rejects.toThrow(/chiffres/);
		await expect(directory.setAccountActive('6061', false)).rejects.toThrow(/utilisé/);
		await directory.setAccountActive('60614', false);
		const [first] = await directory.listCategories('EXPENSE');
		const edit = { ...first!, newAccountLabel: '' };
		const { id, isAsset, ...input } = edit;
		expect(isAsset).toBe(false);
		await expect(directory.saveCategory({ ...input, accountCode: '60614' }, id)).rejects.toThrow(
			/désactivé/
		);
		await directory.saveCategory({ ...input, accountCode: '6068', label: 'Renommée' }, id);
		await directory.saveCategory({
			label: 'Essai',
			kind: 'EXPENSE',
			accountCode: '21541',
			newAccountLabel: 'Moteurs',
			explanation: '',
			keywords: '',
			topic: 'equipment'
		});
		expect((await directory.listAccounts()).length).toBeGreaterThan(800);
	});

	it('points every default category to an existing account', async () => {
		const codes = new Set((await directory.listAccounts()).map((account) => account.code));
		const missing = (await db().category.findMany()).filter((c) => !codes.has(c.accountCode));
		expect(missing).toEqual([]);
	});
});

describe('backups', () => {
	it('detects a wrong key', () => {
		const sealed = encrypt(Buffer.from('data'), 'first-secret-value');
		expect(() => decrypt(sealed, 'other-secret-value')).toThrow(/clé/);
		expect(() => decrypt(Buffer.from('nothing'), 'x')).toThrow(/sauvegarde/);
	});

	it('restores database and files', async () => {
		const files = localStorage(`${context.folder}/files`);
		const key = await files.put('a.pdf', Buffer.from('%PDF'), 'application/pdf');
		await expect(files.get('../app.sqlite')).rejects.toThrow(/Invalid/);
		const name = await createBackup();
		const content = await readBackup(name);
		await db().organization.update({ where: { id: 1 }, data: { name: 'Modifiée' } });
		await restoreBackup(content);
		expect((await directory.getOrganization()).name).toBe('Association de démonstration');
		expect((await files.get(key)).toString()).toBe('%PDF');
		expect((await listBackups()).length).toBeGreaterThanOrEqual(2);
		await expect(readBackup('../../etc/passwd')).rejects.toThrow(/introuvable/);
	});

	it('restores a link to a row numbered after it: a payer added after the child', async () => {
		const child = await db().person.create({
			data: { firstName: 'Léa', lastName: 'Exemple', matchKey: 'restore-child', source: 'MANUAL' }
		});
		const payer = await db().person.create({
			data: { firstName: 'Marc', lastName: 'Exemple', matchKey: 'restore-payer', source: 'MANUAL' }
		});
		await db().person.update({ where: { id: child.id }, data: { payerId: payer.id } });
		const content = await readBackup(await createBackup());
		await restoreBackup(content);
		expect((await db().person.findUniqueOrThrow({ where: { id: child.id } })).payerId).toBe(
			payer.id
		);
		await db().person.update({ where: { id: child.id }, data: { payerId: null } });
		await db().person.deleteMany({ where: { id: { in: [child.id, payer.id] } } });
	});

	it('keeps the current accounts when asked to', async () => {
		const content = await readBackup(await createBackup());
		const later = await db().user.create({
			data: { name: 'Plus tard', email: 'later@example.org', passwordHash: '', role: 'VIEWER' }
		});
		await db().organization.update({ where: { id: 1 }, data: { name: 'Modifiée' } });
		await restoreBackup(content, { keepAccounts: true });
		expect((await directory.getOrganization()).name).toBe('Association de démonstration');
		expect(await db().user.findUnique({ where: { id: later.id } })).not.toBeNull();
		await restoreBackup(content);
		expect(await db().user.findUnique({ where: { id: later.id } })).toBeNull();
	});

	it('backs up once a day, and records failures', async () => {
		const day = 86_400_000;
		const start = Date.now() + 10 * day;
		const count = async () => (await listBackups()).length;
		const before = await count();
		await backupIfDue(new Date(start));
		await backupIfDue(new Date(start + day / 2));
		expect(await count()).toBe(before + 1);
		await backupIfDue(new Date(start + day));
		expect(await count()).toBe(before + 2);

		vi.stubEnv('BACKUP_PASSPHRASE', '');
		const silenced = vi.spyOn(console, 'error').mockImplementation(() => {});
		await backupIfDue(new Date(start + 3 * day));
		await backupIfDue(new Date(start + 3 * day + 60_000));
		// Once for the backup; the alert to the administrators fails too, as the SMTP password is
		// sealed with the passphrase that is missing here
		const failures = silenced.mock.calls.filter(([message]) =>
			/Automatic backup failed/.test(message)
		);
		expect(failures).toHaveLength(1);
		expect((await backupStatus()).failedAt).toBe(new Date(start + 3 * day).toISOString());
		silenced.mockRestore();
		vi.unstubAllEnvs();
	});

	it('requires a passphrase', async () => {
		vi.stubEnv('BACKUP_PASSPHRASE', '');
		await expect(createBackup()).rejects.toThrow(/BACKUP_PASSPHRASE/);
		vi.unstubAllEnvs();
	});
});

describe('new versions', () => {
	it('compares version numbers, not their text', () => {
		expect(isNewer('0.1.10', '0.1.9')).toBe(true);
		expect(isNewer('0.1.3', '0.1.3')).toBe(false);
		expect(isNewer('0.1.3', '0.2.0')).toBe(false);
	});

	it('asks once a day and survives a failure', async () => {
		forgetLatestRelease();
		const request = vi.fn(async () => Response.json({ tag_name: 'v9.0.0' }));
		expect((await latestRelease(request, 0))?.version).toBe('9.0.0');
		await latestRelease(request, 1000);
		expect(request).toHaveBeenCalledTimes(1);
		forgetLatestRelease();
		expect(await latestRelease(async () => Promise.reject(new Error('offline')), 0)).toBeNull();
		forgetLatestRelease();
		vi.stubEnv('UPDATE_CHECK', 'off');
		expect(await latestRelease(request, 0)).toBeNull();
		expect(request).toHaveBeenCalledTimes(1);
		vi.unstubAllEnvs();
	});

	it('asks again when an administrator wants to check', async () => {
		forgetLatestRelease();
		await latestRelease(async () => Response.json({ tag_name: 'v0.0.1' }));
		vi.stubGlobal('fetch', async () => Response.json({ tag_name: 'v9.0.0' }));
		const check = () =>
			settingsPage.check({
				request: new Request('http://app', { method: 'POST', body: new FormData() })
			} as Parameters<typeof settingsPage.check>[0]);
		expect(await check()).toEqual({ done: 'La version 9.0.0 est disponible.' });
		vi.stubGlobal('fetch', async () => Promise.reject(new Error('offline')));
		expect(await check()).toMatchObject({ status: 400 });
		vi.unstubAllGlobals();
		forgetLatestRelease();
	});
});

describe('Google Drive storage', () => {
	it('authenticates, uploads and downloads', async () => {
		const request = vi.fn(async (url: string | URL | Request) => {
			const target = String(url);
			if (target.includes('oauth2')) return Response.json({ access_token: 't' });
			if (target.includes('upload')) return Response.json({ id: 'file-1' });
			return new Response('content');
		});
		const settings = { clientId: 'a', clientSecret: 'b', refreshToken: 'c', folderId: 'd' };
		const drive = googleDrive(settings, request as typeof fetch);
		expect(await drive.put('a.pdf', Buffer.from('x'), 'application/pdf')).toBe('file-1');
		expect((await drive.get('file-1')).toString()).toBe('content');
		const failing = googleDrive(settings, async () => new Response(null, { status: 403 }));
		await expect(failing.get('x')).rejects.toThrow(/403/);
	});
});

describe('S3 storage', () => {
	it('signs requests and creates the bucket on first use', async () => {
		const calls: string[] = [];
		let bucket = false;
		const send = vi.fn(async (input: string | URL | Request) => {
			const request = input as Request;
			const path = new URL(request.url).pathname;
			calls.push(`${request.method} ${path.split('/').length - 1}`);
			expect(request.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256/);
			if (path === '/b') bucket = true;
			if (!bucket) return new Response(null, { status: 404 });
			return new Response('content');
		});
		const config = {
			endpoint: 'http://s3:9000/',
			bucket: 'b',
			region: 'us-east-1',
			accessKeyId: 'a',
			secretAccessKey: 's'
		};
		const store = s3(config, send as typeof fetch);
		const key = await store.put('a.pdf', Buffer.from('x'), 'application/pdf');
		expect(key).toMatch(/\.pdf$/);
		expect((await store.get(key)).toString()).toBe('content');
		expect(calls).toEqual(['PUT 2', 'PUT 1', 'PUT 2', 'GET 2']);
		const failing = s3(config, async () => new Response(null, { status: 403 }));
		await expect(failing.get('x')).rejects.toThrow(/403/);
		await expect(failing.put('a', Buffer.from(''), 'a/b')).rejects.toThrow(/403/);
	});
});
