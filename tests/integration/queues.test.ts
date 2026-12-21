import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveContact } from '#lib/server/services/directory';
import { menuCounters } from '#lib/server/services/counters';
import * as purchases from '#lib/server/services/purchases';
import { queues, remainingIn } from '#lib/server/services/queues';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
const ids: number[] = [];

beforeAll(async () => {
	context = await freshDatabase();
	const supplier = await saveContact({
		name: 'Voilerie',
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
	for (const [index, dueDate] of ['2027-02-20', '2027-02-05', '2027-02-12'].entries()) {
		const purchase = await purchases.createPurchase({
			contactId: supplier.id,
			claimantName: '',
			label: `Facture ${index}`,
			supplierRef: '',
			invoiceDate: '2027-02-01',
			dueDate,
			amountCents: 1000,
			categoryId: fuel.id,
			needsReview: false
		});
		ids.push(purchase.id);
	}
});
afterAll(() => context.dispose());

describe('processing queues', () => {
	it('list the unpaid expenses by due date', async () => {
		const { next } = await remainingIn('depenses-a-payer', []);
		expect(next).toEqual([`/depenses/${ids[1]}`, `/depenses/${ids[2]}`, `/depenses/${ids[0]}`]);
	});

	it('leave aside what was skipped', async () => {
		const { next, all } = await remainingIn('depenses-a-payer', [String(ids[1])]);
		expect(all).toHaveLength(3);
		expect(next[0]).toBe(`/depenses/${ids[2]}`);
	});

	it('drop an item once it is dealt with', async () => {
		await purchases.payPurchase(ids[1]!, { paymentDate: '2027-02-06', paymentMethod: 'TRANSFER' });
		const { next } = await remainingIn('depenses-a-payer', []);
		expect(next).toHaveLength(2);
		expect(next).not.toContain(`/depenses/${ids[1]}`);
	});

	it('are empty when nothing waits', async () => {
		expect((await queues.banque.items()).length).toBe(0);
		expect((await queues.caisse.items()).length).toBe(0);
	});

	it('are counted in the menu', async () => {
		const counters = await menuCounters();
		expect(counters['/depenses']).toBe(2);
		expect(counters['/banque/operations?etat=a-traiter']).toBe(0);
	});
});
