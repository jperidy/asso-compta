import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange, summarise } from '#lib/domain/sales-import';
import { db } from '#lib/server/db';
import { dashboard } from '#lib/server/services/dashboard';
import { integrityReport } from '#lib/server/services/integrity';
import { orderedRevenue } from '#lib/server/services/revenue';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;05/02/2027;Alice;;Licence;1;72;756;cotisation;;;F1',
	'C1;05/02/2027;Alice;;Stage;1;175;706;stage;;;F1',
	'C2;06/02/2027;Bob;;Stage;1;100;706;stage;;;F3',
	'C3;07/02/2027;Carl;;Stage;1;50;706;stage;;;F4'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;05/02/2027;Carte bancaire;;247;',
	'C1;F2;16/05/2027;Compte client;;-72;',
	'C2;F3;06/02/2027;Compte client;;40;',
	'C3;F4;07/02/2027;Carte bancaire;;35;',
	'C3;F4;09/02/2027;Compte client;;-17,50;'
].join('\n');
const choices = { system: 'Billetterie', fileNames: 'x', accounts: { '706': '706', '756': '756' } };
const exchange = parseSalesExchange(orders, received);

const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
	await importSales(exchange.sales, exchange.payments, choices);
});
afterAll(() => context.dispose());

describe('credit notes of an outside tool', () => {
	it('lowers the sale, settles it and moves no money', async () => {
		const sale = await db().salesDocument.findFirstOrThrow({
			where: { externalRef: 'C1' },
			include: { derived: true }
		});
		expect(sale.status).toBe('PAID');
		expect(sale.derived.map((c) => [c.kind, c.externalRef, c.totalCents])).toEqual([
			['INVOICE', 'F1', 24700],
			['CREDIT_NOTE', 'F2', 7200]
		]);
		expect(await balance('756')).toBe(0);
		expect(await balance('512')).toBe(24700 + 3500);
		expect(await balance('4197')).toBe(0);
		// What is billed less the money in: a customer's credit stays on their own account
		expect(await balance('411')).toBe(30750 - 28200);
		expect((await integrityReport()).findings).toEqual([]);
		expect(summarise(exchange).unpaid.map((s) => s.reference)).toEqual(['C2', 'C3']);
	});

	it('leaves only the real balance to collect', async () => {
		const data = await dashboard('2027-06-01');
		expect(data.externalOpen.map((s) => [s.externalRef, s.remainingCents])).toEqual([
			['C2', 6000],
			['C3', 1500]
		]);
		const ordered = await orderedRevenue(2027);
		expect(ordered).toMatchObject({ orderedCents: 27500 + 3250, remainingCents: 7500 });
		// Credit notes are taken off what was billed, not added to it
		expect(data.billedCents).toBe(ordered.invoicedCents);
	});

	it('creates nothing more when the same files come back', async () => {
		await importSales(exchange.sales, exchange.payments, choices);
		expect(await db().salesDocument.count()).toBe(8);
	});
});
