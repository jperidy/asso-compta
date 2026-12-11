import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Statement } from '#lib/domain/ofx';
import { db } from '#lib/server/db';
import { integrityReport } from '#lib/server/services/integrity';
import {
	importStatements,
	transferSuggestions,
	undo,
	validateTransfers
} from '#lib/server/services/bank';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const statement = (number: string, amountCents: number, date: string): Statement => ({
	bankId: '1',
	branchId: '1',
	number,
	savings: false,
	start: '2027-03-01',
	balanceCents: 0,
	balanceDate: date,
	lines: [{ fitid: `${number}-1`, date, amountCents, label: 'VIREMENT', reference: '' }]
});

const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

describe('transfers between the association accounts', () => {
	it('proposes the pair, books both lines through account 58 and nets it to zero', async () => {
		await importStatements([
			statement('1', -30000, '2027-03-10'),
			statement('2', 30000, '2027-03-11')
		]);
		const [pair] = await transferSuggestions();
		expect(pair).toBeDefined();
		await validateTransfers([{ debitId: pair!.debit.id, creditId: pair!.credit.id }]);
		expect(await balance('58')).toBe(0);
		expect(await db().bankTransaction.count({ where: { posted: true } })).toBe(2);
		expect(await transferSuggestions()).toHaveLength(0);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('refuses two lines that are not a transfer', async () => {
		await importStatements([statement('3', -100, '2027-04-01'), statement('4', 200, '2027-04-01')]);
		const lines = await db().bankTransaction.findMany({ where: { posted: false } });
		await expect(
			validateTransfers([{ debitId: lines[0]!.id, creditId: lines[1]!.id }])
		).rejects.toThrow(/virement/);
	});

	it('lets one side be undone on its own', async () => {
		const posted = await db().bankTransaction.findFirstOrThrow({ where: { posted: true } });
		await undo(posted.id);
		expect(await balance('58')).not.toBe(0);
	});
});
