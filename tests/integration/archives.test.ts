import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { archiveBefore, archiveSummary, searchArchives } from '#lib/server/services/archives';
import { saveContact } from '#lib/server/services/directory';
import * as purchases from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const expense = async (contactId: number, categoryId: number, invoiceDate: string) =>
	purchases.createPurchase(
		{
			contactId,
			claimantName: '',
			label: 'Essence du zodiac',
			supplierRef: 'F-12',
			invoiceDate,
			dueDate: null,
			amountCents: 4250,
			categoryId,
			needsReview: false
		},
		{ paymentDate: invoiceDate, paymentMethod: 'CASH' }
	);

beforeAll(async () => {
	context = await freshDatabase();
	const supplier = await saveContact({
		name: 'Station du port',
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
	});
	const fuel = await category('Carburant');
	await expense(supplier.id, fuel.id, '2025-06-10');
	await expense(supplier.id, fuel.id, '2026-02-10');
});
afterAll(() => context.dispose());

describe('the archives', () => {
	it('copy what is older than the day and nothing else', async () => {
		const { added } = await archiveBefore('2026-01-01');
		expect(added).toBe(2);
		const rows = await searchArchives({});
		expect(rows.map((r) => r.kind).sort()).toEqual(['CASH', 'EXPENSE']);
		expect(rows.every((r) => r.date < '2026-01-01')).toBe(true);
	});

	it('add nothing when copied again', async () => {
		expect((await archiveBefore('2026-01-01')).added).toBe(0);
		expect((await archiveSummary()).total).toBe(2);
	});

	it('find a record by supplier, by amount and by year', async () => {
		expect(await searchArchives({ q: 'station' })).toHaveLength(2);
		expect(await searchArchives({ q: '42,50' })).toHaveLength(2);
		expect(await searchArchives({ q: 'zodiac', year: '2024' })).toHaveLength(0);
		expect(await searchArchives({ kind: 'CASH' })).toHaveLength(1);
	});

	it('refuse an invalid day', async () => {
		await expect(archiveBefore('demain')).rejects.toThrow('date valide');
	});
});
