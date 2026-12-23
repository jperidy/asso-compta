import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { createPurchase } from '#lib/server/services/purchases';
import { GET } from '../../src/routes/pieces/[id]/+server';
import { category, freshDatabase } from './setup';

let database: Awaited<ReturnType<typeof freshDatabase>>;
let fileId: number;
let orphanId: number;

beforeAll(async () => {
	database = await freshDatabase();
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
	fileId = (await attach({ purchaseId: purchase.id }, file)).id;
	orphanId = (await attach({ purchaseId: purchase.id }, file)).id;
	await db().attachment.update({ where: { id: orphanId }, data: { purchaseId: null } });
});

afterAll(() => database.dispose());

const request = (id: number, access: string | null) =>
	GET({
		params: { id: String(id) },
		locals: {
			user: access === null ? null : { id: 1, email: '', name: '', access, timeAccess: '' }
		}
	} as unknown as Parameters<typeof GET>[0]);

const status = async (id: number, access: string | null) =>
	request(id, access).then(
		(response) => response.status,
		(error: { status: number }) => error.status
	);

describe('reading an attached file', () => {
	it('is open to those who can open the application of its record', async () => {
		expect(await status(fileId, 'depenses:read')).toBe(200);
		expect(await status(fileId, 'depenses:limited')).toBe(200);
		expect(await status(fileId, 'depenses:write')).toBe(200);
	});

	it('is refused to an account of another application, or without any access', async () => {
		expect(await status(fileId, 'caisse:limited')).toBe(403);
		expect(await status(fileId, 'ventes:write,materiel:write')).toBe(403);
		expect(await status(fileId, '')).toBe(403);
		expect(await status(fileId, null)).toBe(403);
	});

	it('keeps a file without a record for the administrators', async () => {
		expect(await status(orphanId, 'depenses:write')).toBe(403);
		expect(await status(orphanId, 'administration:write')).toBe(200);
	});

	it('still answers that an unknown file does not exist', async () => {
		expect(await status(99999, 'depenses:read')).toBe(404);
	});
});
