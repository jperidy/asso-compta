import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { attach } from '#lib/server/services/attachments';
import { createPurchase } from '#lib/server/services/purchases';
import { googleDrive } from '#lib/server/storage/google-drive';
import { localStorage } from '#lib/server/storage';
import { s3 } from '#lib/server/storage/s3';
import { GET } from '../../src/routes/pieces/[id]/+server';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let photoId: number;
let documentId: number;
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from('picture bytes')]);
const pdf = Buffer.from('%PDF-1.4 an invoice');

beforeAll(async () => {
	context = await freshDatabase();
	const purchase = await createPurchase({
		contactId: null,
		claimantName: 'Camille',
		label: 'Cahiers',
		supplierRef: '',
		invoiceDate: '2026-03-02',
		dueDate: null,
		amountCents: 1200,
		categoryId: (await category('Carburant')).id,
		needsReview: false
	});
	photoId = (await attach({ purchaseId: purchase.id }, new File([png], 'a.png'), { isPhoto: true }))
		.id;
	documentId = (await attach({ purchaseId: purchase.id }, new File([pdf], 'a.pdf'))).id;
});
afterAll(() => context.dispose());

const ask = (id: number, access: string, headers: Record<string, string> = {}) =>
	Promise.resolve(
		GET({
			params: { id: String(id) },
			request: new Request('http://localhost/pieces/' + id, { headers }),
			locals: { user: { id: 1, email: '', name: '', access, timeAccess: '' } }
		} as unknown as Parameters<typeof GET>[0])
	);

describe('serving an attached file', () => {
	it('sends the bytes with their size, as a stream', async () => {
		const response = await ask(documentId, 'depenses:read');
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('application/pdf');
		expect(response.headers.get('content-length')).toBe(String(pdf.length));
		expect(response.body).toBeInstanceOf(ReadableStream);
		expect(Buffer.from(await response.arrayBuffer()).equals(pdf)).toBe(true);
	});

	it('keeps documents out of the cache of the browser', async () => {
		const response = await ask(documentId, 'depenses:read');
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.get('etag')).toBeNull();
	});

	it('lets the browser keep a picture, and ask again each time whether it changed', async () => {
		const first = await ask(photoId, 'depenses:read');
		const etag = first.headers.get('etag')!;
		expect(etag).toMatch(/^"[0-9a-f]{64}"$/);
		expect(first.headers.get('cache-control')).toBe('private, no-cache');
		const again = await ask(photoId, 'depenses:read', { 'if-none-match': etag });
		expect(again.status).toBe(304);
		expect(again.headers.get('etag')).toBe(etag);
		expect(await again.text()).toBe('');
		expect((await ask(photoId, 'depenses:read', { 'if-none-match': '"other"' })).status).toBe(200);
	});

	it('never says "not modified" to someone who may not read the file', async () => {
		const etag = (await ask(photoId, 'depenses:read')).headers.get('etag')!;
		await expect(ask(photoId, 'caisse:write', { 'if-none-match': etag })).rejects.toMatchObject({
			status: 403
		});
	});
});

describe('opening a stored file as a stream', () => {
	const text = async (stream: ReadableStream<Uint8Array>) =>
		Buffer.from(await new Response(stream).arrayBuffer()).toString();

	it('on the disk, and refuses a file that is not there', async () => {
		const store = localStorage(context.folder + '/stream');
		const key = await store.put('a.pdf', Buffer.from('from disk'), 'application/pdf');
		expect(await text(await store.open(key))).toBe('from disk');
		await expect(store.open('missing.pdf')).rejects.toThrow();
	});

	it('from S3, without reading it first', async () => {
		const send = vi.fn(async () => new Response('from s3'));
		const store = s3(
			{
				endpoint: 'http://s3:9000',
				bucket: 'b',
				region: 'r',
				accessKeyId: 'a',
				secretAccessKey: 's'
			},
			send as unknown as typeof fetch
		);
		expect(await text(await store.open('k.pdf'))).toBe('from s3');
		const failing = s3(
			{
				endpoint: 'http://s3:9000',
				bucket: 'b',
				region: 'r',
				accessKeyId: 'a',
				secretAccessKey: 's'
			},
			async () => new Response(null, { status: 403 })
		);
		await expect(failing.open('k.pdf')).rejects.toThrow(/403/);
	});

	it('from Google Drive', async () => {
		const request = async (url: string | URL | Request) =>
			String(url).includes('oauth2')
				? Response.json({ access_token: 't' })
				: new Response('from drive');
		const drive = googleDrive(
			{ clientId: 'a', clientSecret: 'b', refreshToken: 'c', folderId: 'd' },
			request as typeof fetch
		);
		expect(await text(await drive.open('file-1'))).toBe('from drive');
	});
});
