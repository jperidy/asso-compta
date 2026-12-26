import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { cancelOpening, openingPosted, postOpening } from '#lib/server/services/opening';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const balanceOf = async (code: string) => {
	const lines = await db().journalLine.findMany({ where: { accountCode: code } });
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

describe('opening balances', () => {
	it('refuses nothing to post and unknown accounts', async () => {
		await expect(postOpening('2026-01-01', [])).rejects.toThrow('au moins un solde');
		await expect(
			postOpening('2026-01-01', [{ accountCode: '999999', side: 'debit', cents: 100 }])
		).rejects.toThrow('Compte inconnu');
	});

	it('posts the balances once, carrying the rest forward', async () => {
		const gap = await postOpening('2026-01-01', [
			{ accountCode: '512', side: 'debit', cents: 90000 },
			{ accountCode: '53', side: 'debit', cents: 5000 },
			{ accountCode: '401', side: 'credit', cents: 20000 }
		]);
		expect(gap).toEqual({ accountCode: '110', cents: 75000 });
		expect(await openingPosted()).toBe(true);
		expect(await balanceOf('512')).toBe(90000);
		expect(await balanceOf('110')).toBe(-75000);
		await expect(
			postOpening('2026-01-01', [{ accountCode: '512', side: 'debit', cents: 1 }])
		).rejects.toThrow('déjà saisis');
	});

	it('can be cancelled and entered again', async () => {
		await cancelOpening();
		expect(await openingPosted()).toBe(false);
		expect(await balanceOf('512')).toBe(0);
	});

	it('reports the gap even when the balance already carries a 110 line', async () => {
		const gap = await postOpening('2026-01-01', [
			{ accountCode: '512', side: 'debit', cents: 90000 },
			{ accountCode: '110', side: 'credit', cents: 50000 }
		]);
		expect(gap).toEqual({ accountCode: '110', cents: 40000 });
		await cancelOpening();
	});
});

describe('opening from a trial balance', () => {
	it('creates the accounts the chart does not know, with their label', async () => {
		const { parseOpeningCsv } = await import('#lib/domain/opening');
		const rows = parseOpeningCsv(
			'Compte;Libellé;Débit;Crédit\n512;Banque;100;\n371;Stock de marchandises;50;\n1068;Réserves;;150\n'
		);
		if (await openingPosted()) await cancelOpening();
		expect(await postOpening('2027-01-01', rows)).toBeNull();
		const stock = await db().account.findUniqueOrThrow({ where: { code: '371' } });
		expect(stock.label).toBe('Stock de marchandises');
		expect(stock.custom).toBe(true);
	});
});
