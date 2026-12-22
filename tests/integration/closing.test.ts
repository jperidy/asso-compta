import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { closeFiscalYear, closingChecklist } from '#lib/server/services/closing';
import { listReviews, recordReview } from '#lib/server/services/review';
import { saveContact } from '#lib/server/services/directory';
import { setLock } from '#lib/server/services/period';
import * as purchases from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let fuel: number;
let bill: number;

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
	bill = (await expense('2025-05-10')).id;
});
afterAll(() => context.dispose());

const year = () => db().fiscalYear.findFirstOrThrow({ where: { label: '2025' } });

describe('closing a fiscal year', () => {
	it('is refused until the months are locked and the word is typed', async () => {
		const { id } = await year();
		const items = await closingChecklist(id);
		expect(items.find((item) => item.id === 'lock')?.ok).toBe(false);
		await expect(closeFiscalYear(id, '2025')).rejects.toThrow(/Verrouillez|verrouillés/);
		await setLock('2026-03-31', '');
		await expect(closeFiscalYear(id, 'oui')).rejects.toThrow('Tapez « 2025 »');
	});

	it('lists the steps in the order a year is closed, and only the required ones block', async () => {
		const { id } = await year();
		const items = await closingChecklist(id);
		expect(items.map((item) => item.id)).toEqual([
			'drafts',
			'bank',
			'cash',
			'cutoff',
			'depreciation',
			'interest',
			'grants',
			'manual',
			'review',
			'lock'
		]);
		expect(items.filter((item) => item.kind === 'advisory').map((item) => item.id)).toEqual([
			'cutoff',
			'grants'
		]);
		expect(items.find((item) => item.id === 'manual')?.kind).toBe('info');
	});

	it('waits for the accountant to approve the year', async () => {
		const { id } = await year();
		await expect(closeFiscalYear(id, '2025')).rejects.toThrow(/cabinet a validé/);
		await expect(
			recordReview(id, { reviewedOn: '2026-03-17', reviewer: ' ', remark: '' })
		).rejects.toThrow('Indiquez qui');
		await expect(
			recordReview(id, { reviewedOn: 'hier', reviewer: 'Cabinet Exemple', remark: '' })
		).rejects.toThrow('Date');
		await recordReview(id, {
			reviewedOn: '2026-03-17',
			reviewer: 'Cabinet Exemple',
			remark: 'RAS'
		});
		expect(await listReviews(id)).toHaveLength(1);
		const item = (await closingChecklist(id)).find((entry) => entry.id === 'review');
		expect(item).toMatchObject({ ok: true });
		expect(item?.detail).toContain('Cabinet Exemple');
	});

	it('carries the balances forward and refuses any further entry', async () => {
		const { id } = await year();
		await closeFiscalYear(id, '2025');
		expect((await year()).closed).toBe(true);
		const opening = await db().journalEntry.findFirstOrThrow({
			where: { sourceType: 'CARRYFORWARD' },
			include: { lines: true }
		});
		expect(opening.date).toBe('2026-01-01');
		const net = (code: string) =>
			opening.lines
				.filter((line) => line.accountCode === code)
				.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
		expect(net('401')).toBe(-5000);
		expect(net('129')).toBe(5000);
		await expect(expense('2025-06-01')).rejects.toThrow(/verrouill|clôtur/);
		await expect(closeFiscalYear(id, '2025')).rejects.toThrow('déjà clôturé');
	});

	it('corrects a closed year on the first day of the open one', async () => {
		await setLock('2025-12-31', 'Correction après clôture');
		await purchases.cancelPurchase(bill);
		const reversal = await db().journalEntry.findFirstOrThrow({
			where: { sourceType: 'PURCHASE', sourceId: bill, reversesId: { not: null } }
		});
		expect(reversal.date).toBe('2026-01-01');
		expect(reversal.label).toContain('écriture du 10/05/2025');
	});
});
