import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { completeBackup, createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { decrypt } from '#lib/server/crypto';
import { db } from '#lib/server/db';
import { accountantArchive } from '#lib/server/exports/accounting';
import { attach, readAttachment } from '#lib/server/services/attachments';
import { createPurchase } from '#lib/server/services/purchases';
import { filesFolder } from '#lib/server/storage';
import { googleDrive } from '#lib/server/storage/google-drive';
import { category, freshDatabase } from './setup';

let database: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	database = await freshDatabase();
});

afterAll(() => database.dispose());

const files = () => readdirSync(filesFolder());
const entries = (backup: Buffer) =>
	Object.keys(unzipSync(decrypt(backup, process.env.BACKUP_PASSPHRASE!)));

describe('attached files follow the data', () => {
	let attachmentId: number;
	let complete: Buffer;

	it('keeps them out of the stored backups and puts them in the downloaded one', async () => {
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
		const file = new File(['%PDF-1.4 facture'], 'facture.pdf', { type: 'application/pdf' });
		attachmentId = (await attach({ purchaseId: purchase.id }, file)).id;

		const name = await createBackup();
		expect(entries(await readBackup(name))).toEqual(['database.json']);

		complete = await completeBackup(name);
		expect(entries(complete)).toContain(`files/${files()[0]}`);
	});

	it('restores a lost file once, however many times the backup is restored', async () => {
		rmSync(join(filesFolder(), files()[0]!));
		expect((await readAttachment(attachmentId))?.content).toBeNull();

		expect(await restoreBackup(complete)).toEqual({ missingFiles: 0 });
		expect(await restoreBackup(complete)).toEqual({ missingFiles: 0 });
		expect(files()).toHaveLength(1);
		expect((await readAttachment(attachmentId))?.content?.toString()).toBe('%PDF-1.4 facture');
	});

	it('still builds the accountant archive when a file is gone, and says so', async () => {
		rmSync(join(filesFolder(), files()[0]!));
		const year = await db().fiscalYear.findFirstOrThrow();
		const archive = unzipSync((await accountantArchive(year.id)).content);
		expect(strFromU8(archive['justificatifs-manquants.txt']!)).toContain('facture.pdf');
	});

	it('reports the files that neither the backup nor the storage holds', async () => {
		const incomplete = await readBackup(await createBackup());
		expect(await restoreBackup(incomplete)).toEqual({ missingFiles: 1 });
	});
});

describe('Google Drive', () => {
	const drive = (answer: (url: URL) => Response) => {
		const asked: URL[] = [];
		const request = (async (input: string) => {
			const url = new URL(input);
			if (url.host === 'oauth2.googleapis.com') return Response.json({ access_token: 'token' });
			asked.push(url);
			return answer(url);
		}) as typeof fetch;
		const settings = { clientId: 'a', clientSecret: 'b', refreshToken: 'c', folderId: 'folder' };
		return { storage: googleDrive(settings, request), asked };
	};

	it('finds a restored file by its former key instead of uploading it again', async () => {
		const { storage, asked } = drive((url) =>
			url.pathname.endsWith('/files')
				? Response.json({ files: [{ id: 'drive-id' }] })
				: new Response(null, { status: 404 })
		);
		expect(await storage.restore('abc.pdf', Buffer.from('x'), 'application/pdf')).toBe('drive-id');
		expect(asked.map((url) => url.pathname)).not.toContain('/upload/drive/v3/files');
		expect(asked.at(-1)?.searchParams.get('q')).toBe(
			"name = 'abc.pdf' and trashed = false and 'folder' in parents"
		);
	});

	it('uploads a file it has never seen', async () => {
		const { storage } = drive((url) => {
			if (url.pathname.startsWith('/upload')) return Response.json({ id: 'new-id' });
			return url.pathname.endsWith('/files')
				? Response.json({ files: [] })
				: new Response(null, { status: 404 });
		});
		expect(await storage.restore('abc.pdf', Buffer.from('x'), 'application/pdf')).toBe('new-id');
	});
});
