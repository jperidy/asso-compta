import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { addGrant, cancelRelease, postRelease, proposeRelease } from '#lib/server/services/grants';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let yearId: number;

beforeAll(async () => {
	context = await freshDatabase();
	await addGrant({
		label: 'Matériel',
		amountCents: 100000,
		startDate: '2027-01-01',
		years: 5
	});
	const year = await db().fiscalYear.upsert({
		where: { label: '2027' },
		create: { label: '2027', startDate: '2027-01-01', endDate: '2027-12-31' },
		update: {}
	});
	yearId = year.id;
});
afterAll(() => context.dispose());

describe('investment grant release', () => {
	it('proposes the straight-line share of the year', async () => {
		const proposal = await proposeRelease(yearId);
		expect(proposal.totalCents).toBe(20000);
	});

	it('posts one entry once, and reverses it on cancel', async () => {
		await postRelease(yearId);
		await expect(postRelease(yearId)).rejects.toThrow('déjà passée');
		const balance = async (code: string) =>
			(
				await db().journalLine.aggregate({
					where: { accountCode: code },
					_sum: { debitCents: true, creditCents: true }
				})
			)._sum;
		expect((await balance('139')).debitCents).toBe(20000);
		expect((await balance('747')).creditCents).toBe(20000);
		await cancelRelease(yearId);
		expect((await proposeRelease(yearId)).posted).toBe(false);
	});

	it('refuses a non positive amount or an absurd duration', async () => {
		await expect(
			addGrant({ label: 'x', amountCents: 0, startDate: '2027-01-01', years: 5 })
		).rejects.toThrow('positif');
		await expect(
			addGrant({ label: 'x', amountCents: 5, startDate: '2027-01-01', years: 80 })
		).rejects.toThrow('durée');
	});
});
