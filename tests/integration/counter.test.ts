import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { counterSale, daySummary } from '#lib/server/services/counter';
import * as products from '#lib/server/services/products';
import { freshDatabase } from './setup';

let productId: number;

const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	await freshDatabase();
	productId = (
		await db().product.create({
			data: { name: 'Crêpe', unit: 'pièce', unitPriceCents: 250, atCounter: true }
		})
	).id;
});

describe('counter sales', () => {
	it('numbers tickets apart and settles cash at once', async () => {
		const id = await counterSale({
			date: '2027-06-01',
			items: [{ productId, quantity: 4 }],
			method: 'CASH',
			contactId: null
		});
		const ticket = await db().salesDocument.findUniqueOrThrow({ where: { id } });
		expect(ticket.number).toMatch(/^T/);
		expect(ticket.totalCents).toBe(1000);
		expect(await balance('53')).toBe(1000);
	});

	it('waits on the bank for cards and keeps cheques in hand', async () => {
		await counterSale({
			date: '2027-06-01',
			items: [{ productId, quantity: 1 }],
			method: 'CARD',
			contactId: null
		});
		await counterSale({
			date: '2027-06-01',
			items: [{ productId, quantity: 2 }],
			method: 'CHEQUE',
			contactId: null
		});
		expect(await balance('5112')).toBe(500);
		const summary = await daySummary('2027-06-01');
		expect(summary.count).toBe(3);
		expect(summary.totalCents).toBe(1750);
		expect(summary.cashCents).toBe(1000);
	});

	it('manages the products of the till, with their picture', async () => {
		const picture = (name: string) => new File([new Uint8Array([255, 216, 255])], name);
		const input = { name: 'Glace', unit: 'pièce', unitPriceCents: 300, atCounter: true };
		await expect(
			products.createProduct(input, new File(['%PDF-1.4'], 'glace.pdf'))
		).rejects.toThrow('photo');
		const { id } = await products.createProduct({ ...input, active: false }, picture('a.jpg'));
		await expect(products.createProduct(input)).rejects.toThrow('déjà ce nom');
		const former = (await products.getProduct(id))!.photoId;
		await products.updateProduct(id, { ...input, active: false }, picture('b.jpg'));
		expect((await products.getProduct(id))!.photoId).not.toBe(former);
		expect(await db().attachment.count({ where: { productId: id } })).toBe(1);
		expect((await products.tillProducts()).map((each) => each.name)).toEqual(['Crêpe', 'Glace']);

		await products.updateProduct(id, { ...input, atCounter: false, active: false });
		expect(await products.tillProducts()).toHaveLength(1);
		expect(await products.tillProducts({ all: true })).toHaveLength(2);
		await expect(
			counterSale({
				date: '2027-06-03',
				items: [{ productId: id, quantity: 1 }],
				method: 'CASH',
				contactId: null
			})
		).rejects.toThrow();
		await products.removeProductPhoto(id);
		expect((await products.getProduct(id))!.photoId).toBeNull();
		await products.deleteProduct(id);
	});

	it('refuses an empty basket and reports an empty day', async () => {
		await expect(
			counterSale({ date: '2027-06-01', items: [], method: 'CASH', contactId: null })
		).rejects.toThrow('Ajoutez au moins un article.');
		expect((await daySummary('2027-06-02')).count).toBe(0);
	});
});
