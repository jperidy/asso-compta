import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, isMysql } from '#lib/server/db';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

/** The columns each index of a table starts with, whatever the engine */
async function indexedColumns(table: string) {
	if (isMysql()) {
		const rows = await db().$queryRawUnsafe<{ column_name: string; seq_in_index: bigint }[]>(
			`SELECT column_name, seq_in_index FROM information_schema.statistics
			 WHERE table_schema = DATABASE() AND table_name = '${table}'`
		);
		return rows.filter((row) => Number(row.seq_in_index) === 1).map((row) => row.column_name);
	}
	const indexes = await db().$queryRawUnsafe<{ name: string }[]>(`PRAGMA index_list("${table}")`);
	const first = await Promise.all(
		indexes.map((index) =>
			db().$queryRawUnsafe<{ name: string }[]>(`PRAGMA index_info("${index.name}")`)
		)
	);
	return first.map((columns) => columns[0]!.name);
}

describe('indexes of the tables that grow with the years', () => {
	it('lets the lines of an entry, and the lines of an account, be found without a scan', async () => {
		const columns = await indexedColumns('JournalLine');
		expect(columns).toContain('entryId');
		expect(columns).toContain('accountCode');
	});

	it.each([
		['SalesLine', 'documentId'],
		['SalesPayment', 'documentId'],
		['BankMatch', 'transactionId'],
		['Session', 'userId'],
		['UserToken', 'userId'],
		['Attachment', 'purchaseId'],
		['Attachment', 'salesDocumentId'],
		['Purchase', 'contactId'],
		['SalesDocument', 'contactId']
	])('has one on %s.%s', async (table, column) => {
		expect(await indexedColumns(table)).toContain(column);
	});

	it('is used by the plan of the query that reads the lines of entries', async () => {
		if (isMysql()) return;
		const plan = await db().$queryRawUnsafe<{ detail: string }[]>(
			'EXPLAIN QUERY PLAN SELECT * FROM "JournalLine" WHERE "entryId" IN (1, 2, 3)'
		);
		expect(plan.map((row) => row.detail).join(' ')).toMatch(/USING INDEX JournalLine_entryId_idx/);
	});
});
