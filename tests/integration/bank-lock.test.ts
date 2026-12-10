import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Statement } from '#lib/domain/ofx';
import { db } from '#lib/server/db';
import { importStatements } from '#lib/server/services/bank';
import { setLock } from '#lib/server/services/period';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const statement = (date: string, fitid: string): Statement => ({
	bankId: '1',
	branchId: '1',
	number: '42',
	savings: false,
	start: date,
	balanceCents: 1000,
	balanceDate: date,
	lines: [{ fitid, date, amountCents: 1000, label: 'VIR TEST', reference: '' }]
});

describe('importing into a locked period', () => {
	it('is refused for lines inside the lock and accepted after it', async () => {
		await setLock('2025-06-30', '');
		await expect(importStatements([statement('2025-06-10', 'A1')])).rejects.toThrow(
			/période verrouillée/
		);
		expect(await db().bankTransaction.count()).toBe(0);
		await importStatements([statement('2025-07-02', 'A2')]);
		expect(await db().bankTransaction.count()).toBe(1);
	});
});
