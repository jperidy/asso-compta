import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { readConfig } from '../config';
import { googleDrive } from './google-drive';
import { s3 } from './s3';

export interface Storage {
	put(name: string, content: Buffer, mimeType: string): Promise<string>;
	get(key: string): Promise<Buffer>;
	/** The file as it arrives, for a page that sends it on without holding it all in memory */
	open(key: string): Promise<ReadableStream<Uint8Array>>;
	/** Every file held, each with all the names it is known by: its key, and for Drive its name too */
	list(): Promise<string[][]>;
	/** The backups kept here beside the files, with their date; those of the disk are kept apart */
	backups(): Promise<{ key: string; at: Date }[]>;
	/** Removes a file; one that is already gone is not an error */
	remove(key: string): Promise<void>;
	/** The key under which this file can be read here, null when the storage does not hold it */
	find(key: string): Promise<string | null>;
	/** Stores a file taken from a backup under its former key, or the nearest the storage allows */
	restore(key: string, content: Buffer, mimeType: string): Promise<string>;
}

export const storageKeyPattern = /^[\w-]+(\.\w+)?$/;

export function localStorage(folder: string): Storage & { keys(): Promise<string[]> } {
	const path = (key: string) => {
		if (!storageKeyPattern.test(key)) throw new Error('Invalid storage key');
		return join(resolve(folder), key);
	};
	return {
		async put(name, content) {
			const extension = /\.\w{1,8}$/.exec(name)?.[0].toLowerCase() ?? '';
			const key = `${randomUUID()}${extension}`;
			await mkdir(folder, { recursive: true });
			await writeFile(path(key), content, { mode: 0o600 });
			return key;
		},
		get: async (key) => readFile(path(key)),
		async open(key) {
			// Opening is asynchronous: a missing file must fail here, not in the middle of an answer
			await stat(path(key));
			return Readable.toWeb(createReadStream(path(key))) as ReadableStream<Uint8Array>;
		},
		find: async (key) =>
			stat(path(key)).then(
				() => key,
				() => null
			),
		async restore(key, content) {
			await mkdir(folder, { recursive: true });
			await writeFile(path(key), content, { mode: 0o600 });
			return key;
		},
		keys: () => readdir(folder).catch(() => []),
		backups: async () => [],
		remove: async (key) => rm(path(key), { force: true }),
		async list() {
			const names = await readdir(folder).catch(() => [] as string[]);
			return names.filter((name) => storageKeyPattern.test(name)).map((name) => [name]);
		}
	};
}

export const filesFolder = () => join(readConfig().dataDir, 'files');

export function storage(): Storage {
	const config = readConfig();
	if (config.storageDriver === 'google-drive') return googleDrive(config.google);
	if (config.storageDriver === 's3') return s3(config.s3);
	return localStorage(filesFolder());
}
