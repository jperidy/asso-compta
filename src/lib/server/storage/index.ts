import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { readConfig } from '../config';
import { googleDrive } from './google-drive';
import { s3 } from './s3';

export interface Storage {
	put(name: string, content: Buffer, mimeType: string): Promise<string>;
	get(key: string): Promise<Buffer>;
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
		keys: () => readdir(folder).catch(() => [])
	};
}

export const filesFolder = () => join(readConfig().dataDir, 'files');

export function storage(): Storage {
	const config = readConfig();
	if (config.storageDriver === 'google-drive') return googleDrive(config.google);
	if (config.storageDriver === 's3') return s3(config.s3);
	return localStorage(filesFolder());
}
