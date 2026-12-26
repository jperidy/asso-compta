import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let fuel: number;
let insurance: number;
let boat: number;
let activity: number;

const base = {
	claimantName: '',
	label: 'Achat groupé',
	supplierRef: '',
	invoiceDate: '2027-04-01',
	dueDate: null,
	needsReview: false
};

const line = (amountCents: number, categoryId: number, axisValueId: number | null = null) => ({
	label: '',
	amountCents,
	categoryId,
	axisValueId,
	serviceStart: '',
	serviceEnd: ''
});

const create = (amountCents: number, lines?: ReturnType<typeof line>[]) =>
	purchases.createPurchase({
		...base,
		contactId: supplier,
		amountCents,
		categoryId: fuel,
		lines
	});

const entries = (id: number) =>
	db().journalEntry.findMany({
		where: { sourceType: 'PURCHASE', sourceId: id },
		include: { lines: true },
		orderBy: { id: 'asc' }
	});

beforeAll(async () => {
	context = await freshDatabase();
	supplier = (
		await saveContact({
			name: 'Quincaillerie',
			kind: 'SUPPLIER',
			attention: '',
			address: '',
			zipCode: '',
			city: '',
			email: '',
			phone: '',
			siret: '',
			iban: '',
			notes: '',
			defaultCategoryId: null
		})
	).id;
	fuel = (await category('Carburant')).id;
	insurance = (await category('Assurances')).id;
	boat = (await category('Immobilisation : bateaux, moteurs et matériel nautique')).id;
	activity = (await db().axisValue.create({ data: { name: 'Stages' } })).id;
});
afterAll(() => context.dispose());

describe('an expense shared over several categories', () => {
	it('keeps a single line for a plain expense', async () => {
		const purchase = await create(5000);
		const lines = await db().purchaseLine.findMany({ where: { purchaseId: purchase.id } });
		expect(lines).toHaveLength(1);
		expect(lines[0]!.amountCents).toBe(5000);
		expect(lines[0]!.categoryId).toBe(fuel);
	});

	it('posts one line per share and one for the supplier', async () => {
		const purchase = await create(10000, [line(7000, fuel, activity), line(3000, insurance)]);
		const [entry] = await entries(purchase.id);
		expect(entry!.lines).toHaveLength(3);
		const byAccount = Object.fromEntries(entry!.lines.map((l) => [l.accountCode, l]));
		expect(byAccount['6061']!.debitCents).toBe(7000);
		expect(byAccount['616']!.debitCents).toBe(3000);
		expect(byAccount['401']!.creditCents).toBe(10000);
		expect(purchase.categoryId).toBe(fuel);
		const stored = await db().purchaseLine.findMany({
			where: { purchaseId: purchase.id },
			orderBy: { position: 'asc' }
		});
		expect(stored[0]!.axisValueId).toBe(activity);
	});

	it('refuses a split that does not add up', async () => {
		await expect(create(10000, [line(7000, fuel)])).rejects.toThrow('Il reste');
		await expect(create(10000, [line(7000, fuel), line(4000, insurance)])).rejects.toThrow(
			'dépassent'
		);
	});

	it('splits a credit note the same way, with the sides reversed', async () => {
		const purchase = await create(-6000, [line(-4000, fuel), line(-2000, insurance)]);
		const [entry] = await entries(purchase.id);
		const byAccount = Object.fromEntries(entry!.lines.map((l) => [l.accountCode, l]));
		expect(byAccount['401']!.debitCents).toBe(6000);
		expect(byAccount['6061']!.creditCents).toBe(4000);
	});

	it('uses the asset supplier account only when every share is an asset', async () => {
		const mixed = await create(10000, [line(6000, boat), line(4000, fuel)]);
		expect((await entries(mixed.id))[0]!.lines.some((l) => l.accountCode === '401')).toBe(true);
		const assets = await create(10000, [line(6000, boat), line(4000, boat)]);
		expect((await entries(assets.id))[0]!.lines.some((l) => l.accountCode === '404')).toBe(true);
	});

	it('reposts the invoice when the split changes and keeps the payments', async () => {
		const purchase = await create(10000, [line(7000, fuel), line(3000, insurance)]);
		await purchases.payPurchase(purchase.id, {
			paymentDate: '2027-04-10',
			paymentMethod: 'TRANSFER'
		});
		await purchases.setPurchaseLines(purchase.id, [line(2000, fuel), line(8000, insurance)]);
		const after = await purchases.getPurchase(purchase.id);
		expect(after!.categoryId).toBe(insurance);
		expect(after!.lines.map((l) => l.amountCents)).toEqual([2000, 8000]);
		expect(after!.paymentDate).toBe('2027-04-10');
		expect((await integrityReport()).errors).toBe(0);
	});

	it('keeps the split when the rest of the form is saved, and refuses a new amount', async () => {
		const purchase = await create(10000, [line(7000, fuel), line(3000, insurance)]);
		const form = { ...base, contactId: supplier, amountCents: 10000, categoryId: boat };
		await purchases.updatePurchase(purchase.id, { ...form, label: 'Renommée' });
		const after = await purchases.getPurchase(purchase.id);
		expect(after!.label).toBe('Renommée');
		expect(after!.lines).toHaveLength(2);
		expect(after!.categoryId).toBe(fuel);
		await expect(
			purchases.updatePurchase(purchase.id, { ...form, amountCents: 12000 })
		).rejects.toThrow('répartie');
	});

	it('goes back to a single line when it is given one', async () => {
		const purchase = await create(10000, [line(7000, fuel), line(3000, insurance)]);
		await purchases.setPurchaseLines(purchase.id, [line(10000, insurance)]);
		const after = await purchases.getPurchase(purchase.id);
		expect(after!.lines).toHaveLength(1);
		expect(after!.categoryId).toBe(insurance);
	});
});
