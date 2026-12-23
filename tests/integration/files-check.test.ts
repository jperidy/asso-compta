import { existsSync, utimesSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { checkFiles, setOrphansAside } from '#lib/server/services/files-check';
import { createPurchase } from '#lib/server/services/purchases';
import { filesFolder } from '#lib/server/storage';
import { googleDrive } from '#lib/server/storage/google-drive';
import { s3 } from '#lib/server/storage/s3';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let purchaseId: number;
beforeAll(async () => {
	context = await freshDatabase();
	purchaseId = (
		await createPurchase({
			contactId: null,
			claimantName: 'Camille',
			label: 'Cahiers',
			supplierRef: '',
			invoiceDate: '2026-03-02',
			dueDate: null,
			amountCents: 1200,
			categoryId: (await category('Carburant')).id,
			needsReview: false
		})
	).id;
});
afterAll(() => context.dispose());
afterEach(() => {
	vi.unstubAllGlobals();
	delete process.env.STORAGE_DRIVER;
});

const add = (text: string) =>
	attach(
		{ purchaseId },
		new File([`%PDF-1.4 ${text}`], `${text}.pdf`, { type: 'application/pdf' })
	);
const path = (key: string) => join(filesFolder(), key);
const old = (file: string) => utimesSync(file, new Date(2020, 1, 1), new Date(2020, 1, 1));

describe('checking the stored files, on the disk', () => {
	it('finds nothing wrong when every file is there and intact', async () => {
		await add('one');
		await add('two');
		const report = await checkFiles();
		expect(report).toMatchObject({ referenced: 2, stored: 2, verified: 2, sampled: false });
		expect([report.missing, report.orphans, report.corrupted]).toEqual([[], [], []]);
	});

	it('finds a file that is gone, a file nobody refers to, and a file that changed', async () => {
		const gone = await add('gone');
		const changed = await add('changed');
		await rm(path(gone.storageKey));
		writeFileSync(path(changed.storageKey), '%PDF-1.4 changed by someone');
		writeFileSync(path('stray.pdf'), 'left behind');
		const report = await checkFiles();
		expect(report.missing.map((file) => file.id)).toEqual([gone.id]);
		expect(report.corrupted.map((file) => file.id)).toEqual([changed.id]);
		expect(report.orphans).toEqual(['stray.pdf']);
		await db().attachment.deleteMany({ where: { id: gone.id } });
		await db().attachment.deleteMany({ where: { id: changed.id } });
		await rm(path(changed.storageKey));
		await rm(path('stray.pdf'));
	});

	it('does not mistake a file named like a backup for one, when a record has it', async () => {
		const notes = await attach(
			{ purchaseId },
			new File(['%PDF-1.4 notes'], 'notes.bak', { type: 'application/pdf' })
		);
		expect(notes.storageKey).toMatch(/\.bak$/);
		const report = await checkFiles();
		expect(report.missing).toEqual([]);
		expect(report.verified).toBe(report.referenced);
		await db().attachment.delete({ where: { id: notes.id } });
		await rm(path(notes.storageKey));
	});

	it('sets aside the old files nobody refers to, and nothing else', async () => {
		const kept = await add('kept');
		writeFileSync(path('old-stray.pdf'), 'left behind long ago');
		old(path('old-stray.pdf'));
		writeFileSync(path('new-stray.pdf'), 'just uploaded, the record is not written yet');
		const done = await setOrphansAside();
		expect(done).toEqual({ moved: 1, kept: 1 });
		expect(existsSync(path('old-stray.pdf'))).toBe(false);
		expect(existsSync(join(context.folder, 'orphans', 'old-stray.pdf'))).toBe(true);
		expect(existsSync(path('new-stray.pdf'))).toBe(true);
		expect(existsSync(path(kept.storageKey))).toBe(true);
		expect((await checkFiles()).orphans).toEqual(['new-stray.pdf']);
		await rm(path('new-stray.pdf'));
	});
});

/** A bucket in memory, answering what the application asks of S3 */
function fakeBucket(pageSize = 2) {
	const objects = new Map<string, Buffer>();
	const send = async (input: Request | string | URL) => {
		const request = input as Request;
		const url = new URL(request.url);
		const key = decodeURIComponent(url.pathname.split('/').slice(2).join('/'));
		if (request.method === 'PUT') {
			if (key) objects.set(key, Buffer.from(await request.arrayBuffer()));
			return new Response(null, { status: 200 });
		}
		if (url.searchParams.get('list-type') === '2') {
			const keys = [...objects.keys()].sort();
			const from = Number(url.searchParams.get('continuation-token') ?? 0);
			const page = keys.slice(from, from + pageSize);
			const more = from + pageSize < keys.length;
			return new Response(
				`<?xml version="1.0"?><ListBucketResult><IsTruncated>${more}</IsTruncated>${
					more ? `<NextContinuationToken>${from + pageSize}</NextContinuationToken>` : ''
				}${page.map((name) => `<Contents><Key>${name}</Key></Contents>`).join('')}</ListBucketResult>`
			);
		}
		const found = objects.get(key);
		if (!found) return new Response(null, { status: 404 });
		return request.method === 'HEAD' ? new Response(null) : new Response(new Uint8Array(found));
	};
	return { objects, send };
}

const config = {
	endpoint: 'http://s3:9000',
	bucket: 'b',
	region: 'us-east-1',
	accessKeyId: 'a',
	secretAccessKey: 's'
};

describe('listing what a storage holds', () => {
	it('on S3, across the pages of the answer', async () => {
		const bucket = fakeBucket(2);
		const store = s3(config, bucket.send as unknown as typeof fetch);
		const keys = [];
		for (let i = 0; i < 5; i++) keys.push(await store.put(`f${i}.pdf`, Buffer.from('x'), 'a/b'));
		expect((await store.list()).flat().sort()).toEqual(keys.sort());
	});

	it('on Google Drive, giving the identifier and the name of each file', async () => {
		const pages = [
			{ files: [{ id: 'id-1', name: 'a.pdf' }], nextPageToken: 'next' },
			{ files: [{ id: 'id-2', name: 'former-key.pdf' }] }
		];
		let page = 0;
		const request = async (url: string | URL | Request) => {
			if (String(url).includes('oauth2')) return Response.json({ access_token: 't' });
			expect(String(url)).toContain('trashed');
			if (page === 1) expect(String(url)).toContain('pageToken=next');
			return Response.json(pages[page++]);
		};
		const drive = googleDrive(
			{ clientId: 'a', clientSecret: 'b', refreshToken: 'c', folderId: 'd' },
			request as typeof fetch
		);
		expect(await drive.list()).toEqual([
			['id-1', 'a.pdf'],
			['id-2', 'former-key.pdf']
		]);
	});
});

describe('checking the files of a remote storage', () => {
	it('looks at every file listed, and at a sample of the contents only', async () => {
		const bucket = fakeBucket(3);
		vi.stubGlobal('fetch', bucket.send);
		process.env.STORAGE_DRIVER = 's3';
		process.env.S3_ENDPOINT = config.endpoint;
		process.env.S3_BUCKET = config.bucket;
		process.env.S3_ACCESS_KEY_ID = 'a';
		process.env.S3_SECRET_ACCESS_KEY = 's';
		await db().attachment.deleteMany();
		const made = [];
		for (let i = 0; i < 6; i++) made.push(await add(`remote${i}`));
		const [first] = made;
		bucket.objects.set(first!.storageKey, Buffer.from('%PDF-1.4 not what was sent'));
		bucket.objects.set('stray.pdf', Buffer.from('x'));
		// The backups are kept in the same storage: they are not files nobody refers to
		bucket.objects.set('a-backup.bak', Buffer.from('x'));
		bucket.objects.delete(made[1]!.storageKey);

		const full = await checkFiles({ sample: 100 });
		expect(full).toMatchObject({ stored: 6, referenced: 6, verified: 5, sampled: false });
		expect(full.missing.map((file) => file.id)).toEqual([made[1]!.id]);
		expect(full.orphans).toEqual(['stray.pdf']);
		expect(full.corrupted.map((file) => file.id)).toEqual([first!.id]);

		const partial = await checkFiles({ sample: 2 });
		expect(partial).toMatchObject({ verified: 2, sampled: true });
		expect(partial.missing).toHaveLength(1);
		await expect(setOrphansAside()).rejects.toThrow(/disque/);
	});
});
