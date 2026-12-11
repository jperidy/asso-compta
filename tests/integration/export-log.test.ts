import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { exportFreshness, recordExport } from '#lib/server/services/export-log';
import { post } from '#lib/server/services/ledger';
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
});
afterAll(() => context.dispose());

const book = () =>
	db().$transaction((tx) =>
		post(
			tx,
			{
				journal: 'OD',
				date: '2026-05-01',
				label: 'Test',
				pieceRef: 'T',
				pieceDate: '2026-05-01',
				lines: [
					{ accountCode: '512', debitCents: 100, creditCents: 0 },
					{ accountCode: '706', debitCents: 0, creditCents: 100 }
				]
			},
			{ type: 'TEST', id: 1 }
		)
	);

describe('export freshness', () => {
	it('knows nothing before a first export', async () => {
		expect(await exportFreshness(yearId)).toBeNull();
	});

	it('counts the entries booked after the last export', async () => {
		await book();
		await recordExport(yearId, 'archive');
		expect((await exportFreshness(yearId))?.entriesSince).toBe(0);
		await new Promise((resolve) => setTimeout(resolve, 20));
		await book();
		expect((await exportFreshness(yearId))?.entriesSince).toBe(1);
	});
});
