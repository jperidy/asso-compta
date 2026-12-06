import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { db } from '#lib/server/db';
import { integrityReport } from '#lib/server/services/integrity';
import { cancelCutoff, postCutoff, proposeCutoff } from '#lib/server/services/cutoff';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let yearId: number;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;15/12/2027;Alice;;Stage de février;1;160;706;stage;01/02/2028;05/02/2028;F1',
	'C2;10/12/2027;Bob;;Bon cadeau;1;50;706;bon_cadeau;;;F2',
	'C3;10/12/2027;Carl;;Stage d’été;1;100;706;stage;05/07/2027;09/07/2027;F3'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;15/12/2027;Carte bancaire;;160;',
	'C2;F2;10/12/2027;Carte bancaire;;50;',
	'C3;F3;10/12/2027;Carte bancaire;;100;'
].join('\n');

const balance = async (accountCode: string, upTo?: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode, ...(upTo && { entry: { date: { lte: upTo } } }) },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.creditCents ?? 0) - (_sum.debitCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
	const { sales, payments } = parseSalesExchange(orders, received);
	await importSales(sales, payments, {
		system: 'Billetterie',
		fileNames: 'x',
		accounts: { '706': '706' }
	});
	yearId = (await db().fiscalYear.findFirstOrThrow({ where: { startDate: '2027-01-01' } })).id;
});
afterAll(() => context.dispose());

describe('year-end cut-off', () => {
	it('proposes the prepaid stage and the gift voucher, not the stage already held', async () => {
		const found = await proposeCutoff(yearId);
		expect(found.posted).toBe(false);
		expect(found.prepaid.map((item) => item.amountCents)).toEqual([16000]);
		expect(found.vouchers.map((item) => item.amountCents)).toEqual([5000]);
	});

	it('books each chosen line at the year end and reverses it the next day', async () => {
		const found = await proposeCutoff(yearId);
		expect(await postCutoff(yearId, [found.prepaid[0]!.key, found.vouchers[0]!.key])).toBe(2);
		expect(await balance('487', '2027-12-31')).toBe(16000);
		expect(await balance('419', '2027-12-31')).toBe(5000);
		expect(await balance('706', '2027-12-31')).toBe(31000 - 21000);
		expect(await balance('487')).toBe(0);
		expect(await balance('419')).toBe(0);
		expect((await proposeCutoff(yearId)).posted).toBe(true);
		expect((await integrityReport()).findings).toEqual([]);
		await expect(postCutoff(yearId, [found.prepaid[0]!.key])).rejects.toThrow(/déjà/);
	});

	it('can be cancelled, then done again', async () => {
		await cancelCutoff(yearId);
		expect((await proposeCutoff(yearId)).posted).toBe(false);
		expect(await balance('487', '2027-12-31')).toBe(0);
		const found = await proposeCutoff(yearId);
		await expect(postCutoff(yearId, [])).rejects.toThrow(/au moins/);
		expect(await postCutoff(yearId, [found.prepaid[0]!.key])).toBe(1);
	});
});
