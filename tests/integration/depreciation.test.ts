import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import {
	cancelDepreciation,
	postDepreciation,
	proposeDepreciation
} from '#lib/server/services/depreciation';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let yearId: number;

beforeAll(async () => {
	context = await freshDatabase();
	yearId = (
		await db().fiscalYear.create({
			data: { label: '2026', startDate: '2026-01-01', endDate: '2026-12-31' }
		})
	).id;
	await db().assetLine.createMany({
		data: [
			{ label: 'Annexe', date: '2025-01-01', amountCents: 100000, years: 5, accountCode: '2154' },
			{ label: 'Sans compte', date: '2025-01-01', amountCents: 50000, years: 5, accountCode: '' }
		]
	});
});
afterAll(() => context.dispose());

const balanceOf = async (code: string) => {
	const lines = await db().journalLine.findMany({ where: { accountCode: code } });
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

describe('depreciation of the inventory', () => {
	it('proposes one line per asset account and counts what has no account', async () => {
		const proposal = await proposeDepreciation(yearId);
		expect(proposal.accounts).toEqual([
			{ assetCode: '2154', depreciationCode: '28154', yearCents: 20000 }
		]);
		expect(proposal.withoutAccount).toBe(1);
		expect(proposal.posted).toBe(false);
	});

	it('posts once, then refuses a second time, and can be cancelled', async () => {
		await postDepreciation(yearId);
		expect(await balanceOf('6811')).toBe(20000);
		expect(await balanceOf('28154')).toBe(-20000);
		await expect(postDepreciation(yearId)).rejects.toThrow('déjà passées');
		await cancelDepreciation(yearId);
		expect(await balanceOf('6811')).toBe(0);
		expect((await proposeDepreciation(yearId)).posted).toBe(false);
	});

	it('refuses a closed year', async () => {
		await db().fiscalYear.update({ where: { id: yearId }, data: { closed: true } });
		await expect(postDepreciation(yearId)).rejects.toThrow('clôturé');
	});
});
