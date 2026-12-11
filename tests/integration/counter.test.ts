import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { counterSale, daySummary } from '#lib/server/services/counter';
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
		await db().product.create({ data: { name: 'Crêpe', unit: 'pièce', unitPriceCents: 250 } })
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

	it('refuses an empty basket and reports an empty day', async () => {
		await expect(
			counterSale({ date: '2027-06-01', items: [], method: 'CASH', contactId: null })
		).rejects.toThrow('Ajoutez au moins un article.');
		expect((await daySummary('2027-06-02')).count).toBe(0);
	});
});
