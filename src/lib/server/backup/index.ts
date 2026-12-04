import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync, zipSync } from 'fflate';
import { readConfig } from '../config';
import { closeDb, db } from '../db';
import { decrypt, encrypt } from '../crypto';
import { BusinessError } from '../errors';
import { passphrase } from '../secrets';
import { filesFolder, localStorage, storage } from '../storage';

const folder = () => join(readConfig().dataDir, 'backups');
const keptBackups = 30;

export async function createBackup(now = new Date()) {
	const secret = passphrase();
	await mkdir(folder(), { recursive: true });
	const snapshot = join(folder(), `snapshot-${randomBytes(6).toString('hex')}.sqlite`);
	await db().$executeRawUnsafe(`VACUUM INTO '${snapshot.replaceAll("'", "''")}'`);
	const entries: Record<string, Uint8Array> = { 'app.sqlite': await readFile(snapshot) };
	await rm(snapshot);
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

export async function restoreBackup(content: Buffer) {
	const entries = unzipSync(decrypt(content, passphrase()));
	const database = entries['app.sqlite'];
	if (!database || Buffer.from(database.subarray(0, 15)).toString() !== 'SQLite format 3') {
		throw new BusinessError('La sauvegarde ne contient pas de base de données valide.');
	}
	await createBackup();
	const url = readConfig().databaseUrl.replace(/^file:/, '');
	await writeFile(`${url}.restore`, database);
	await closeDb();
	await Promise.all(
		['-wal', '-shm', '-journal'].map((suffix) => rm(url + suffix, { force: true }))
	);
	await rename(`${url}.restore`, url);
	await mkdir(filesFolder(), { recursive: true });
	for (const [path, data] of Object.entries(entries)) {
		const key = /^files\/([\w-]+(\.\w+)?)$/.exec(path)?.[1];
		if (key) await writeFile(join(filesFolder(), key), data);
	}
	await db().session.deleteMany();
}
