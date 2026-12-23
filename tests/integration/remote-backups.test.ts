import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createBackup, pruneRemoteBackups } from '#lib/server/backup';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { createPurchase } from '#lib/server/services/purchases';
import { googleDrive } from '#lib/server/storage/google-drive';
import { localStorage } from '#lib/server/storage';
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
	for (const name of [
		'STORAGE_DRIVER',
		'S3_ENDPOINT',
		'S3_BUCKET',
		'S3_ACCESS_KEY_ID',
		'S3_SECRET_ACCESS_KEY'
	]) {
		delete process.env[name];
	}
});

const config = {
	endpoint: 'http://s3:9000',
	bucket: 'b',
	region: 'us-east-1',
	accessKeyId: 'a',
	secretAccessKey: 's'
};

/** A bucket in memory that keeps the date of each object and can delete them */
function fakeBucket() {
	const objects = new Map<string, { content: Buffer; at: Date }>();
	const deleted: string[] = [];
	let failDeletes = false;
	const send = async (input: Request | string | URL) => {
		const request = input as Request;
		const url = new URL(request.url);
		const key = decodeURIComponent(url.pathname.split('/').slice(2).join('/'));
		if (request.method === 'PUT') {
			if (key)
				objects.set(key, { content: Buffer.from(await request.arrayBuffer()), at: new Date() });
			return new Response(null, { status: 200 });
		}
		if (request.method === 'DELETE') {
			if (failDeletes) return new Response(null, { status: 500 });
			deleted.push(key);
			objects.delete(key);
			return new Response(null, { status: 204 });
		}
		if (url.searchParams.get('list-type') === '2') {
			const contents = [...objects]
				.sort(([a], [b]) => a.localeCompare(b))
				.map(
					([name, { at }]) =>
						`<Contents><Key>${name}</Key><LastModified>${at.toISOString()}</LastModified></Contents>`
				);
			return new Response(
				`<?xml version="1.0"?><ListBucketResult><IsTruncated>false</IsTruncated>${contents.join('')}</ListBucketResult>`
			);
		}
		const found = objects.get(key);
		if (!found) return new Response(null, { status: 404 });
		return request.method === 'HEAD'
			? new Response(null)
			: new Response(new Uint8Array(found.content));
	};
	return { objects, deleted, send, failDeletes: (on: boolean) => (failDeletes = on) };
}

const useBucket = (bucket: ReturnType<typeof fakeBucket>) => {
	vi.stubGlobal('fetch', bucket.send);
	process.env.STORAGE_DRIVER = 's3';
	process.env.S3_ENDPOINT = config.endpoint;
	process.env.S3_BUCKET = config.bucket;
	process.env.S3_ACCESS_KEY_ID = 'a';
	process.env.S3_SECRET_ACCESS_KEY = 's';
};

const dayAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
const addBackups = (bucket: ReturnType<typeof fakeBucket>, count: number) =>
	Array.from({ length: count }, (_, index) => {
		const key = `backup-${String(index).padStart(2, '0')}.bak`;
		// The higher the number, the older
		bucket.objects.set(key, { content: Buffer.from('encrypted'), at: dayAgo(index + 1) });
		return key;
	});

describe('what a storage knows of the backups it holds', () => {
	it('on S3: the backups with their date, and nothing else', async () => {
		const bucket = fakeBucket();
		const store = s3(config, bucket.send as unknown as typeof fetch);
		bucket.objects.set('a.bak', { content: Buffer.from('x'), at: dayAgo(2) });
		bucket.objects.set('b.pdf', { content: Buffer.from('x'), at: dayAgo(1) });
		const found = await store.backups();
		expect(found.map((backup) => backup.key)).toEqual(['a.bak']);
		expect(found[0]!.at.getTime()).toBeCloseTo(dayAgo(2).getTime(), -4);
	});

	it('on S3: removes a file, and fails loudly when the storage refuses', async () => {
		const bucket = fakeBucket();
		const store = s3(config, bucket.send as unknown as typeof fetch);
		bucket.objects.set('a.bak', { content: Buffer.from('x'), at: new Date() });
		await store.remove('a.bak');
		expect(bucket.objects.size).toBe(0);
		bucket.objects.set('a.bak', { content: Buffer.from('x'), at: new Date() });
		bucket.failDeletes(true);
		await expect(store.remove('a.bak')).rejects.toThrow(/500/);
	});

	it('on Google Drive: only files named like a backup, and removing puts them in the bin', async () => {
		const calls: { method: string; url: string; body: string }[] = [];
		const request = async (url: string | URL | Request, init?: RequestInit) => {
			if (String(url).includes('oauth2')) return Response.json({ access_token: 't' });
			calls.push({
				method: init?.method ?? 'GET',
				url: String(url),
				body: String(init?.body ?? '')
			});
			if (init?.method === 'PATCH') return Response.json({});
			return Response.json({
				files: [
					{
						id: 'id-1',
						name: 'sauvegarde-2026-12-01T10-00-00-000Z.bak',
						createdTime: dayAgo(3).toISOString()
					},
					{ id: 'id-2', name: 'facture.pdf', createdTime: dayAgo(2).toISOString() }
				]
			});
		};
		const drive = googleDrive(
			{ clientId: 'a', clientSecret: 'b', refreshToken: 'c', folderId: 'd' },
			request as typeof fetch
		);
		expect((await drive.backups()).map((backup) => backup.key)).toEqual(['id-1']);
		await drive.remove('id-1');
		const patch = calls.find((call) => call.method === 'PATCH')!;
		expect(patch.url).toContain('/files/id-1');
		expect(JSON.parse(patch.body)).toEqual({ trashed: true });
	});

	it('on the disk: no backups of the storage, since they are kept apart', async () => {
		expect(await localStorage(context.folder + '/none').backups()).toEqual([]);
	});
});

describe('keeping the last 30 backups of a remote storage', () => {
	it('removes the older ones and keeps the 30 newest', async () => {
		const bucket = fakeBucket();
		useBucket(bucket);
		const keys = addBackups(bucket, 35);
		expect(await pruneRemoteBackups()).toBe(5);
		expect([...bucket.objects.keys()].sort()).toEqual(keys.slice(0, 30));
		expect(bucket.deleted.sort()).toEqual(keys.slice(30));
	});

	it('does nothing below 30, and nothing on the disk', async () => {
		const bucket = fakeBucket();
		useBucket(bucket);
		addBackups(bucket, 30);
		expect(await pruneRemoteBackups()).toBe(0);
		vi.unstubAllGlobals();
		delete process.env.STORAGE_DRIVER;
		expect(await pruneRemoteBackups()).toBe(0);
	});

	it('never removes a file that a record points to, whatever its name', async () => {
		const bucket = fakeBucket();
		useBucket(bucket);
		// A receipt whose file name ends in .bak: its key does as well, and it is the oldest of all
		const file = await attach({ purchaseId }, new File(['%PDF-1.4 notes'], 'notes.bak'));
		expect(file.storageKey).toMatch(/\.bak$/);
		bucket.objects.set(file.storageKey, {
			content: Buffer.from('%PDF-1.4 notes'),
			at: dayAgo(900)
		});
		addBackups(bucket, 31);
		expect(await pruneRemoteBackups()).toBe(1);
		expect(bucket.objects.has(file.storageKey)).toBe(true);
		expect(bucket.deleted).not.toContain(file.storageKey);
		await db().attachment.delete({ where: { id: file.id } });
	});

	it('is done by each backup, and a refusal of the storage does not fail the backup', async () => {
		const bucket = fakeBucket();
		useBucket(bucket);
		addBackups(bucket, 35);
		const name = await createBackup();
		// 35 older ones and the new one: 6 too many
		expect([...bucket.objects.keys()].filter((key) => key.endsWith('.bak'))).toHaveLength(30);
		expect(name).toMatch(/^sauvegarde-/);

		addBackups(bucket, 35);
		bucket.failDeletes(true);
		const silenced = vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(createBackup()).resolves.toMatch(/^sauvegarde-/);
		expect(
			silenced.mock.calls.some(([message]) => /Remote backups could not be pruned/.test(message))
		).toBe(true);
		silenced.mockRestore();
	});
});
