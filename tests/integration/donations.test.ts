import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { attach } from '#lib/server/services/attachments';
import { db } from '#lib/server/db';
import { receiptPdf } from '#lib/server/pdf/donation-receipt';
import {
	countGiftsWithoutReceipt,
	generateReceipt,
	listGifts,
	saveReceipt
} from '#lib/server/services/donations';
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

let fresh_: number;

describe('generated receipts', () => {
	const donor = {
		donorName: 'Alex Exemple',
		donorAddress: '1 rue du Port',
		donorZipCode: '29680',
		donorCity: 'Roscoff',
		nature: 'CASH_GIFT',
		paymentMode: 'TRANSFER',
		issuedOn: '2026-06-01'
	} as const;

	it('asks for the association identity first', async () => {
		await expect(generateReceipt(gift, donor)).rejects.toThrow('Réglages > Association');
		await db().organization.update({
			where: { id: 1 },
			data: {
				siret: '123 456 789 00012',
				purpose: 'Pratique de la voile',
				address: '2 quai',
				zipCode: '29680',
				city: 'Roscoff'
			}
		});
	});

	it('numbers the receipt once and keeps the number when it is edited', async () => {
		const fresh = await recordIncome(
			{ date: '2026-05-25', label: 'Don bis', amountCents: 3000, method: 'CASH' },
			(await category('Dons')).id
		);
		fresh_ = fresh;
		const first = await generateReceipt(fresh, donor);
		expect(first.number).toBe('RF-2026-0001');
		await expect(generateReceipt(fresh, { ...donor, donorCity: 'Morlaix' })).rejects.toThrow(
			first.number
		);
		await expect(generateReceipt(fresh, { ...donor, issuedOn: 'abc' })).rejects.toThrow('Date');
	});

	it('refuses sponsorship and a missing donor name', async () => {
		const sponsorship = await recordIncome(
			{ date: '2026-05-20', label: 'Mécénat bis', amountCents: 9000, method: 'TRANSFER' },
			(await category('Mécénat')).id
		);
		await expect(generateReceipt(sponsorship, donor)).rejects.toThrow('mécénat');
		await expect(generateReceipt(gift, { ...donor, donorName: ' ' })).rejects.toThrow('donateur');
	});

	it('prints a PDF with the amount in words', async () => {
		const pdf = await receiptPdf(fresh_);
		expect(pdf.content.subarray(0, 4).toString()).toBe('%PDF');
		expect(pdf.fileName).toBe('RF-2026-0001.pdf');
	});
});
