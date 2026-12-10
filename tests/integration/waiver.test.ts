import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let fuel: number;

beforeAll(async () => {
	context = await freshDatabase();
	fuel = (await category('Carburant')).id;
});
afterAll(() => context.dispose());

const claim = (claimantName: string, contactId: number | null = null) =>
	purchases.createPurchase({
		contactId,
		claimantName,
		label: 'Essence avancée',
		supplierRef: '',
		invoiceDate: '2026-11-03',
		dueDate: null,
		amountCents: 4000,
		categoryId: fuel,
		needsReview: false
	});

const balanceOf = async (code: string) => {
	const lines = await db().journalLine.findMany({ where: { accountCode: code } });
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

describe('waiving an expense claim', () => {
	it('settles the debt against a gift and keeps the books consistent', async () => {
		const { id } = await claim('Camille');
		expect(await balanceOf('467')).toBe(-4000);
		await purchases.waiveClaim(id, '2026-11-20');
		expect(await balanceOf('467')).toBe(0);
		expect(await balanceOf('75412')).toBe(-4000);
		const purchase = await db().purchase.findUniqueOrThrow({ where: { id } });
		expect([purchase.paymentDate, purchase.paymentMethod]).toEqual(['2026-11-20', 'WAIVER']);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('refuses a second waiver and a supplier invoice', async () => {
		const { id } = await claim('Alex');
		await purchases.waiveClaim(id, '2026-11-21');
		await expect(purchases.waiveClaim(id, '2026-11-22')).rejects.toThrow('déjà réglée');
		const supplier = await db().contact.create({ data: { name: 'Station', kind: 'SUPPLIER' } });
		const invoice = await claim('', supplier.id);
		await expect(purchases.waiveClaim(invoice.id, '2026-11-22')).rejects.toThrow('note de frais');
	});

	it('takes the gift back when the payment is cancelled', async () => {
		const { id } = await claim('Sam');
		await purchases.waiveClaim(id, '2026-11-25');
		await purchases.unpayPurchase(id);
		expect(await balanceOf('467')).toBe(-4000);
	});
});
