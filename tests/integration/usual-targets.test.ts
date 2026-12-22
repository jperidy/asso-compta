import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseBankCsv } from '#lib/domain/bank-csv';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let accountId: number;
let software: number;
let fees: number;

const lineLabelled = (label: string) => db().bankTransaction.findFirstOrThrow({ where: { label } });

beforeAll(async () => {
	context = await freshDatabase();
	software = (await category('Carburant')).id;
	fees = (await category('Assurances')).id;
	const account = await db().bankAccount.create({
		data: {
			bankId: 'B',
			branchId: 'G',
			number: '1',
			name: 'Compte courant',
			accountCode: '512',
			balanceCents: 0,
			balanceDate: '2027-01-01',
			knownSince: '2027-01-01'
		}
	});
	accountId = account.id;
	const csv = [
		'Date;Libellé;Montant',
		'2027-01-05;ABONNEMENT OUTIL 01;-12,00',
		'2027-02-05;ABONNEMENT OUTIL 02;-12,00',
		'2027-03-05;ABONNEMENT OUTIL 03;-12,00',
		'2027-04-05;ABONNEMENT OUTIL 04;-12,00',
		'2027-04-06;COMMISSION CB;-3,00'
	].join('\n');
	await bank.importCsvLines(accountId, parseBankCsv(csv), null);
	const chosen = await db().category.findUniqueOrThrow({ where: { id: software } });
	for (const label of ['ABONNEMENT OUTIL 01', 'ABONNEMENT OUTIL 02', 'ABONNEMENT OUTIL 03']) {
		await bank.classify((await lineLabelled(label)).id, [
			{ accountCode: chosen.accountCode, amountCents: 1200 }
		]);
	}
});
afterAll(() => context.dispose());

describe('usual targets of an operation', () => {
	it('offers what similar operations were classified as', async () => {
		const open = await lineLabelled('ABONNEMENT OUTIL 04');
		expect(await bank.usualTargetsFor(open.id)).toEqual([`category:${software}`]);
	});

	it('puts the category of the rule first', async () => {
		await bank.saveRule({ pattern: 'abonnement outil', categoryId: fees, accountCode: '' });
		const open = await lineLabelled('ABONNEMENT OUTIL 04');
		expect(await bank.usualTargetsFor(open.id)).toEqual([
			`category:${fees}`,
			`category:${software}`
		]);
	});

	it('offers nothing for an operation unlike any other', async () => {
		const open = await lineLabelled('COMMISSION CB');
		expect(await bank.usualTargetsFor(open.id)).toEqual([]);
	});
});
