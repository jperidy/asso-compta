import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { readConfig } from '../config';
import { db } from '../db';
import { dumpDatabase, loadDatabase, type Dump } from './database';
import { decrypt, encrypt } from '../crypto';
import { BusinessError } from '../errors';
import { passphrase } from '../secrets';
import { filesFolder, localStorage, storage } from '../storage';

const folder = () => join(readConfig().dataDir, 'backups');
const keptBackups = 30;
const hour = 3_600_000;

export interface BackupStatus {
	succeededAt?: string;
	failedAt?: string;
}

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

let running: Promise<void> | undefined;

/**
 * Called on visits rather than by a scheduled task, which shared hosting would ask the association to
 * set up. Nothing changes without a visit, so nothing is lost in between.
 */
export function backupIfDue(now = new Date()) {
	const recent = (date: string | undefined, hours: number) =>
		date !== undefined && now.getTime() - Date.parse(date) < hours * hour;
	running ??= (async () => {
		const { succeededAt, failedAt } = await backupStatus();
		if (!recent(succeededAt, 24) && !recent(failedAt, 1)) await createBackup(now);
	})()
		.catch((error) => console.error('Automatic backup failed', error))
		.finally(() => (running = undefined));
	return running;
}

async function writeBackup(now: Date) {
	const secret = passphrase();
	await mkdir(folder(), { recursive: true });
	const entries: Record<string, Uint8Array> = {
		'database.json': strToU8(JSON.stringify(await dumpDatabase()))
	};
	if (readConfig().storageDriver === 'local') {
		const files = localStorage(filesFolder());
		for (const key of await files.keys()) entries[`files/${key}`] = await files.get(key);
	}
	const content = encrypt(zipSync(entries), secret);
	const name = `sauvegarde-${now.toISOString().replace(/[:.]/g, '-')}.bak`;
	await writeFile(join(folder(), name), content, { mode: 0o600 });
	if (readConfig().storageDriver !== 'local') {
		await storage().put(name, content, 'application/octet-stream');
	}
	for (const old of (await listBackups()).slice(keptBackups)) {
		await rm(join(folder(), old.name));
	}
	return name;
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

export async function restoreBackup(content: Buffer, { keepAccounts = false } = {}) {
	const entries = unzipSync(decrypt(content, passphrase()));
	const database = entries['database.json'];
	if (!database) {
		throw new BusinessError('La sauvegarde ne contient pas de base de données valide.');
	}
	await createBackup();
	await loadDatabase(JSON.parse(strFromU8(database)) as Dump, { keepAccounts });
	await mkdir(filesFolder(), { recursive: true });
	for (const [path, data] of Object.entries(entries)) {
		const key = /^files\/([\w-]+(\.\w+)?)$/.exec(path)?.[1];
		if (key) await writeFile(join(filesFolder(), key), data);
	}
	await db().session.deleteMany();
}
