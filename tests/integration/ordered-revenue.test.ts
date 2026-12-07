import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { orderedRevenue } from '#lib/server/services/revenue';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const orders = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;15/12/2027;Alice;;Stage de février;1;160;706;stage;01/02/2028;05/02/2028;F1',
	'C2;10/03/2027;Bob;;Stage d’été;2;100;706;stage;05/07/2027;09/07/2027;F2'
].join('\n');
const received = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;15/12/2027;Carte bancaire;;60;',
	'C2;F2;10/03/2027;Carte bancaire;;200;'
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

describe('ordered revenue', () => {
	it('splits what was ordered, received, left to collect and due next year', async () => {
		expect(await orderedRevenue(2027)).toEqual({
			orders: 2,
			invoicedCents: 36000,
			orderedCents: 36000,
			receivedCents: 26000,
			remainingCents: 10000,
			nextYearCents: 16000
		});
	});

	it('is empty for a year without orders', async () => {
		expect((await orderedRevenue(2026)).orders).toBe(0);
	});
});
