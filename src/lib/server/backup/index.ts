import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readConfig } from '../config';
import { db } from '../db';
import { dumpDatabase, loadDatabase, type Dump } from './database';
import { decrypt, encrypt } from '../crypto';
import { BusinessError } from '../errors';
import { passphrase } from '../secrets';
import { isMailConfigured, sendMail } from '../services/mail';
import { listUsers } from '../services/users';
import { isAdmin } from '#lib/domain/permissions';
import { storage, storageKeyPattern } from '../storage';

const folder = () => join(readConfig().dataDir, 'backups');
const keptBackups = 30;
const hour = 3_600_000;

export interface BackupStatus {
	succeededAt?: string;
	failedAt?: string;
	/** When the administrators were last told that backups were not working */
	alertedAt?: string;
}

/** Alerts are not repeated within this time, and none is sent for a backup younger than the other */
const alertEveryHours = 24;
const staleAfterHours = 36;

const statusFile = () => join(folder(), 'etat.json');

export const backupStatus = (): Promise<BackupStatus> =>
	readFile(statusFile(), 'utf8')
		.then((content) => JSON.parse(content) as BackupStatus)
		.catch(() => ({}));

async function writeStatus(change: BackupStatus) {
	await mkdir(folder(), { recursive: true });
	await writeFile(statusFile(), JSON.stringify({ ...(await backupStatus()), ...change }));
}

/** A failure is recorded, so that the settings can show that backups stopped working */
export async function createBackup(now = new Date()) {
	try {
		const name = await writeBackup(now);
		await writeStatus({ succeededAt: now.toISOString() });
		return name;
	} catch (error) {
		await writeStatus({ failedAt: now.toISOString() });
		throw error;
	}
}

export type DueBackup = 'done' | 'recent' | 'failed';

let running: Promise<DueBackup> | undefined;

/**
 * Called on visits, and by the scheduled call of the host: shared hosting would otherwise ask the
 * association to set up a task of its own. Without either, nothing is made, and nothing changed since.
 * A failure is told to the administrators, once a day.
 */
export function backupIfDue(now = new Date()) {
	const recent = (date: string | undefined, hours: number) =>
		date !== undefined && now.getTime() - Date.parse(date) < hours * hour;
	running ??= (async (): Promise<DueBackup> => {
		const { succeededAt, failedAt } = await backupStatus();
		if (recent(succeededAt, 24)) return 'recent';
		if (recent(failedAt, 1)) return 'failed';
		await createBackup(now);
		return 'done';
	})()
		.catch(async (error) => {
			console.error('Automatic backup failed', error);
			await alertAdministrators(now);
			return 'failed' as const;
		})
		.finally(() => (running = undefined));
	return running;
}

/** Tells the administrators when no backup succeeded for a day and a half, whatever the reason */
export async function backupWatch(origin?: string, now = new Date()) {
	const { succeededAt, failedAt } = await backupStatus();
	// Nothing was ever attempted: a new installation, not a problem
	if (!succeededAt && !failedAt) return;
	if (succeededAt && now.getTime() - Date.parse(succeededAt) < staleAfterHours * hour) return;
	await alertAdministrators(now, origin);
}

/** Never throws: a backup that failed must not fail again because the e-mail did */
async function alertAdministrators(now: Date, origin = process.env.ORIGIN ?? '') {
	try {
		const { alertedAt, succeededAt } = await backupStatus();
		if (alertedAt && now.getTime() - Date.parse(alertedAt) < alertEveryHours * hour) return;
		if (!(await isMailConfigured())) return;
		const administrators = (await listUsers()).filter(
			(user) => user.active && !user.pending && isAdmin({ access: user.access })
		);
		if (!administrators.length) return;
		const last = succeededAt
			? `La dernière sauvegarde réussie date du ${succeededAt.slice(0, 10)}.`
			: 'Aucune sauvegarde n’a encore réussi.';
		const text = [
			'Bonjour,',
			'',
			'La sauvegarde automatique des données ne fonctionne pas.',
			last,
			'',
			`Voir l’état et la corriger : ${origin}/reglages/sauvegardes`,
			'',
			'Cause la plus fréquente : la phrase de chiffrement (BACKUP_PASSPHRASE) est absente ou trop courte, ou le stockage des fichiers ne répond plus.'
		].join('\n');
		for (const { email } of administrators) {
			await sendMail(email, 'La sauvegarde ne fonctionne plus', text);
		}
		await writeStatus({ alertedAt: now.toISOString() });
	} catch (error) {
		console.error('Backup alert not sent', error);
	}
}

async function writeBackup(now: Date) {
	const secret = passphrase();
	await mkdir(folder(), { recursive: true });
	// The attached files are never changed nor erased: keeping one copy per day would only fill the disk
	const entries = { 'database.json': strToU8(JSON.stringify(await dumpDatabase())) };
	const content = encrypt(zipSync(entries), secret);
	const name = `sauvegarde-${now.toISOString().replace(/[:.]/g, '-')}.bak`;
	await writeFile(join(folder(), name), content, { mode: 0o600 });
	if (readConfig().storageDriver !== 'local') {
		await storage().put(name, content, 'application/octet-stream');
		// Past the 30 kept, as on the disk; a refusal of the storage must not lose the backup just made
		await pruneRemoteBackups().catch((error) =>
			console.error('Remote backups could not be pruned', error)
		);
	}
	for (const old of (await listBackups()).slice(keptBackups)) {
		await rm(join(folder(), old.name));
	}
	return name;
}

/**
 * Removes the copies of backups beyond the newest `keep` from a remote storage, where nothing else
 * would. Those are told from the files by their name; a file that a record points to is never one,
 * whatever it is called.
 */
export async function pruneRemoteBackups(keep = keptBackups) {
	if (readConfig().storageDriver === 'local') return 0;
	const files = storage();
	const referenced = new Set(
		(await db().attachment.findMany({ select: { storageKey: true } })).map((a) => a.storageKey)
	);
	const copies = (await files.backups())
		.filter(({ key }) => !referenced.has(key))
		.sort((a, b) => b.at.getTime() - a.at.getTime());
	for (const old of copies.slice(keep)) await files.remove(old.key);
	return Math.max(0, copies.length - keep);
}

export async function listBackups() {
	const names = await readdir(folder()).catch(() => [] as string[]);
	const backups = await Promise.all(
		names
			.filter((name) => name.endsWith('.bak'))
			.map(async (name) => ({ name, size: (await stat(join(folder(), name))).size }))
	);
	return backups.sort((a, b) => b.name.localeCompare(a.name));
}

export async function readBackup(name: string) {
	const known = (await listBackups()).find((backup) => backup.name === name);
	if (!known) throw new BusinessError('Sauvegarde introuvable.');
	return readFile(join(folder(), known.name));
}

const attachedFiles = (dump: Dump) =>
	(dump.tables.attachment ?? []) as { storageKey: string; mimeType: string }[];

function unpack(content: Buffer) {
	const entries = unzipSync(decrypt(content, passphrase()));
	const database = entries['database.json'];
	if (!database) {
		throw new BusinessError('La sauvegarde ne contient pas de base de données valide.');
	}
	return { entries, dump: JSON.parse(strFromU8(database)) as Dump };
}

/**
 * The copy taken off the server: a stored backup plus every file it refers to, so that it can be
 * restored on another server, whatever storage that one uses.
 */
export async function completeBackup(name: string) {
	const { entries, dump } = unpack(await readBackup(name));
	const files = storage();
	for (const { storageKey } of attachedFiles(dump)) {
		const path = `files/${storageKey}`;
		if (entries[path]) continue;
		try {
			entries[path] = new Uint8Array(await files.get(storageKey));
		} catch (error) {
			console.error(`Attached file ${storageKey} left out of the backup`, error);
		}
	}
	return encrypt(zipSync(entries), passphrase());
}

/** Puts back the files the storage lacks; those already there are not stored a second time */
async function restoreFiles(dump: Dump, entries: Record<string, Uint8Array>) {
	const files = storage();
	let missing = 0;
	for (const { storageKey, mimeType } of attachedFiles(dump)) {
		let key = await files.find(storageKey);
		const data = entries[`files/${storageKey}`];
		if (!key && data && storageKeyPattern.test(storageKey)) {
			key = await files.restore(storageKey, Buffer.from(data), mimeType);
		}
		if (!key) missing++;
		else if (key !== storageKey) {
			await db().attachment.updateMany({ where: { storageKey }, data: { storageKey: key } });
		}
	}
	return missing;
}

export async function restoreBackup(content: Buffer, { keepAccounts = false } = {}) {
	const { entries, dump } = unpack(content);
	await createBackup();
	await loadDatabase(dump, { keepAccounts });
	await db().session.deleteMany();
	try {
		return { missingFiles: await restoreFiles(dump, entries) };
	} catch (error) {
		console.error('Attached files could not be restored', error);
		return { missingFiles: attachedFiles(dump).length };
	}
}
