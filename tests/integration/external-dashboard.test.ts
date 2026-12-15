import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { db } from '#lib/server/db';
import { salesPdf } from '#lib/server/pdf/sales-document';
import { dashboard } from '#lib/server/services/dashboard';
import { integrityReport } from '#lib/server/services/integrity';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;02/03/2027;Alice;;Stage;1;160;706;stage;;;F1',
	'C2;03/03/2027;Bob;;Rencontre gratuite;1;0;706;stage;;;F2'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;02/03/2027;Carte bancaire;;60;'
].join('\n');

beforeAll(async () => {
	context = await freshDatabase();
	const { sales, payments } = parseSalesExchange(orders, received);
	await importSales(sales, payments, {
		system: 'Billetterie',
		fileNames: 'x',
		accounts: { '706': '706' }
	});
});
afterAll(() => context.dispose());

describe('external sales on the dashboard', () => {
	it('lists what is left to pay apart from the invoices to collect', async () => {
		const data = await dashboard('2027-06-01', { access: 'administration:write' });
		expect(data.toCollect).toEqual([]);
		expect(data.externalOpen.map((s) => [s.externalRef, s.remainingCents])).toEqual([
			['C1', 10000]
		]);
		expect(data.integrityErrors).toBe(0);
		expect((await integrityReport()).findings).toEqual([]);
	});

	it('closes a free order and prints no invoice for an external sale', async () => {
		const free = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C2' } });
		expect(free.status).toBe('PAID');
		await expect(salesPdf(free.id)).rejects.toThrow('Billetterie');
	});
});
