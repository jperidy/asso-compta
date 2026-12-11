import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attach } from '#lib/server/services/attachments';
import { db } from '#lib/server/db';
import { countGiftsWithoutReceipt, listGifts, saveReceipt } from '#lib/server/services/donations';
import { cancelOperation, recordIncome } from '#lib/server/services/operations';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let gift: number;
let other: number;

beforeAll(async () => {
	context = await freshDatabase();
	const dons = (await category('Dons')).id;
	await recordIncome(
		{ date: '2026-05-01', label: 'Don de M. Exemple', amountCents: 5000, method: 'TRANSFER' },
		dons
	);
	await recordIncome(
		{ date: '2026-05-02', label: 'Mécénat Atelier', amountCents: 20000, method: 'TRANSFER' },
		(await category('Mécénat')).id
	);
	await recordIncome(
		{ date: '2026-05-03', label: 'Cotisation', amountCents: 1500, method: 'CASH' },
		(await category('Cotisations des adhérents')).id
	);
	const gifts = await listGifts();
	[other, gift] = gifts.map((item) => item.operationId) as [number, number];
});
afterAll(() => context.dispose());

describe('gifts and their tax receipts', () => {
	it('lists gifts and sponsorship but not membership fees', async () => {
		const gifts = await listGifts();
		expect(gifts.map((item) => item.amountCents).sort((a, b) => a - b)).toEqual([5000, 20000]);
		expect(await countGiftsWithoutReceipt()).toBe(2);
	});

	it('keeps the receipt number and file, refusing a number used twice', async () => {
		const receipt = await saveReceipt(gift, { number: 'RF-2026-001', issuedOn: '2026-05-10' });
		await attach({ receiptId: receipt.id }, new File([Buffer.from('%PDF-1.4 x')], 'recu.pdf'));
		expect(await countGiftsWithoutReceipt()).toBe(1);
		await expect(
			saveReceipt(other, { number: 'RF-2026-001', issuedOn: '2026-05-10' })
		).rejects.toThrow('déjà utilisé');
		await expect(saveReceipt(other, { number: ' ', issuedOn: '2026-05-10' })).rejects.toThrow(
			'numéro'
		);
		await saveReceipt(gift, { number: 'RF-2026-001', issuedOn: '2026-05-11' });
		expect(await db().donationReceipt.count()).toBe(1);
		expect(
			(await listGifts()).find((item) => item.operationId === gift)?.receipt?.attachments
		).toHaveLength(1);
	});

	it('stops listing a gift once it is cancelled', async () => {
		await cancelOperation(other);
		expect((await listGifts()).map((item) => item.operationId)).toEqual([gift]);
	});
});
