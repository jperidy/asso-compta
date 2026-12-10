import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { runAs } from '#lib/server/actor';
import { saveContact } from '#lib/server/services/directory';
import { activityOf } from '#lib/server/services/activity';
import { lockedUntil, setLock } from '#lib/server/services/period';
import * as purchases from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let fuel: number;

const expense = (invoiceDate: string) =>
	purchases.createPurchase({
		contactId: supplier,
		claimantName: '',
		label: 'Essence',
		supplierRef: '',
		invoiceDate,
		dueDate: null,
		amountCents: 5000,
		categoryId: fuel,
		needsReview: false
	});

beforeAll(async () => {
	context = await freshDatabase();
	supplier = (
		await saveContact({
			name: 'Station',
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
});
afterAll(() => context.dispose());

describe('locking a period', () => {
	it('refuses to post in a locked month and accepts the next one', async () => {
		await setLock('2026-03-31', '');
		expect(await lockedUntil()).toBe('2026-03-31');
		await expect(expense('2026-03-15')).rejects.toThrow('verrouillée jusqu’au 31/03/2026');
		const open = await expense('2026-04-02');
		expect(open.id).toBeGreaterThan(0);
	});

	it('refuses to cancel a payment of a locked month', async () => {
		await setLock('', 'test');
		const purchase = await expense('2026-05-10');
		await purchases.payPurchase(purchase.id, {
			paymentDate: '2026-05-12',
			paymentMethod: 'TRANSFER'
		});
		await setLock('2026-05-31', '');
		await expect(purchases.cancelPurchase(purchase.id)).rejects.toThrow('verrouillée');
	});

	it('asks for a reason to unlock and keeps who did it', async () => {
		await expect(setLock('', '')).rejects.toThrow('pourquoi');
		await runAs({ id: 1, name: 'Admin' }, () => setLock('', 'Facture oubliée en mai'));
		expect(await lockedUntil()).toBe('');
		const log = await db().activityLog.findMany({ where: { entityType: 'PERIOD' } });
		expect(log.map((row) => row.action)).toContain('UNLOCK');
		expect(log.find((row) => row.detail.includes('Facture oubliée'))?.userName).toBe('Admin');
	});

	it('records every posting with its source', async () => {
		const purchase = await expense('2026-06-02');
		const log = await activityOf('PURCHASE', purchase.id);
		expect(log.some((row) => row.action === 'POST')).toBe(true);
	});

	it('refuses a future lock', async () => {
		await expect(setLock('2999-01-31', '')).rejects.toThrow('pas passée');
	});
});
