import { createHash } from 'node:crypto';
import { mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { readConfig } from '../config';
import { db } from '../db';
import { BusinessError } from '../errors';
import { filesFolder, storage } from '../storage';

export interface CheckedFile {
	id: number;
	fileName: string;
}

export interface FilesReport {
	/** Files the storage holds, backups apart, and records that point to one */
	stored: number;
	referenced: number;
	/** Records whose file is not in the storage */
	missing: CheckedFile[];
	/** Files that no record points to */
	orphans: string[];
	/** Files whose content is not what was received */
	corrupted: CheckedFile[];
	/** Files that could not be read at all */
	unreadable: CheckedFile[];
	/** How many contents were compared with their fingerprint */
	verified: number;
	/** The contents of only some of the files were compared */
	sampled: boolean;
	/** Whether the orphans may be set aside from here: files kept on the disk of the server only */
	canSetAside: boolean;
}

const isLocal = () => readConfig().storageDriver === 'local';

/** A backup sent to the storage is not an attached file, though it lives beside them: unless a record has it */
const isBackup = (names: string[], referenced: Set<string>) =>
	names.some((name) => name.endsWith('.bak')) && !names.some((name) => referenced.has(name));

async function fingerprint(stream: ReadableStream<Uint8Array>) {
	const hash = createHash('sha256');
	let size = 0;
	for await (const chunk of stream) {
		hash.update(chunk);
		size += chunk.length;
	}
	return { sha256: hash.digest('hex'), size };
}

const shuffled = <T>(items: T[]) =>
	items
		.map((item) => [Math.random(), item] as const)
		.sort((a, b) => a[0] - b[0])
		.map(([, item]) => item);

/**
 * Compares what the storage holds with what the records say. On the disk every content is checked;
 * elsewhere reading all of them would be long and costly, so `sample` of them are, chosen at random.
 */
export async function checkFiles({ sample = 50, verify = true } = {}): Promise<FilesReport> {
	const [attachments, held] = await Promise.all([
		db().attachment.findMany({
			select: { id: true, fileName: true, storageKey: true, sha256: true, size: true }
		}),
		storage().list()
	]);
	const referenced = new Set(attachments.map((attachment) => attachment.storageKey));
	const files = held.filter((names) => !isBackup(names, referenced));
	const present = new Set(files.flat());
	const found = attachments.filter((attachment) => present.has(attachment.storageKey));
	const toRead = verify ? (isLocal() ? found : shuffled(found).slice(0, sample)) : [];
	const corrupted: CheckedFile[] = [];
	const unreadable: CheckedFile[] = [];
	for (const attachment of toRead) {
		const file = { id: attachment.id, fileName: attachment.fileName };
		try {
			const read = await fingerprint(await storage().open(attachment.storageKey));
			if (read.sha256 !== attachment.sha256 || read.size !== attachment.size) corrupted.push(file);
		} catch (error) {
			console.error(`Attached file ${attachment.storageKey} could not be read`, error);
			unreadable.push(file);
		}
	}
	return {
		stored: files.length,
		referenced: attachments.length,
		missing: attachments
			.filter((attachment) => !present.has(attachment.storageKey))
			.map(({ id, fileName }) => ({ id, fileName })),
		orphans: files
			.filter((names) => !names.some((name) => referenced.has(name)))
			.map(([key]) => key!),
		corrupted,
		unreadable,
		verified: toRead.length,
		sampled: verify && toRead.length < found.length,
		canSetAside: isLocal()
	};
}

/** An upload writes its file before its record: a file this young may be about to be claimed */
const youngerThanMs = 60 * 60 * 1000;

/**
 * Moves the files that no record points to out of the files folder, never deleting them: they are kept
 * in `orphans/` beside it, to be removed by hand once someone is sure.
 */
export async function setOrphansAside(now = Date.now()) {
	if (!isLocal()) {
		throw new BusinessError(
			'La mise de côté ne concerne que les fichiers rangés sur le disque du serveur.'
		);
	}
	const { orphans } = await checkFiles({ verify: false });
	const target = join(readConfig().dataDir, 'orphans');
	let moved = 0;
	for (const key of orphans) {
		const source = join(filesFolder(), key);
		if (now - (await stat(source)).mtimeMs < youngerThanMs) continue;
		await mkdir(target, { recursive: true });
		await rename(source, join(target, key));
		moved++;
	}
	return { moved, kept: orphans.length - moved };
}
