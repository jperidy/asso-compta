import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { convertOuiresa } from '#lib/domain/connectors/ouiresa';
import { parseSalesExchange, summarise } from '#lib/domain/sales-import';
import { db } from '#lib/server/db';
import { dashboard } from '#lib/server/services/dashboard';
import { integrityReport } from '#lib/server/services/integrity';
import { orderedRevenue, revenueRows } from '#lib/server/services/revenue';
import { importSales } from '#lib/server/services/sales-import';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const header =
	'Référence commande;Date de commande;Société;Nom du client;Prénom du client;Email du client;Nom du produit;Quantité du produit;Type du produit;Code comptable du produit;Date de début du produit;Date de fin du produit;Prix du produit TTC unitaire;Prix total de la commande TTC;Reste à payer de la commande';
const order = (ref: string, name: string, product: string, price: string, total: string) =>
	`${ref};2027-03-02 10:00:00;;${name};A;;${product};1;stage;706;;;${price};${total};0`;
const orders = [
	header,
	// Billed, cancelled and billed again without one of its products
	order('C-1', 'UN', 'Stage', '200', '229'),
	order('C-1', 'UN', 'Passeport', '29', '229'),
	// Only the deposit is billed
	order('C-2', 'DEUX', 'Stage long', '300', '300'),
	// Not billed at all
	order('C-3', 'TROIS', 'Balade', '70', '70'),
	// Part of it given back without any money moving
	order('C-4', 'QUATRE', 'Stage', '100', '100')
].join('\n');
const bill = (ref: string, order: string, amount: string, account = '706', product = 'Stage') =>
	`${ref};${order};05/03/2027;${product};${account};${product || 'Vente'};${amount};0`;
const details = [
	'N° Facture;N° Commande;Date facture;Produits;Compte;Libellé;Total TTC;Total TVA',
	bill('F-1', 'C-1', '229'),
	bill('F-2', 'C-1', '-229'),
	bill('F-3', 'C-1', '200'),
	bill('F-4', 'C-2', '90', '70100000', ''),
	bill('F-5', 'C-4', '100'),
	bill('F-6', 'C-4', '-48')
].join('\n');
const payments = [
	'Date de règlement;Client;Facture;Commande;Chèque;Espèce;CB en ligne',
	'05/03/2027;X;F-1;C-1;;;229,00',
	'05/03/2027;X;F-4;C-2;;;90,00',
	'05/03/2027;X;F-5;C-4;;;60,00'
].join('\n');

const converted = convertOuiresa({ orders, details, payments });
const exchange = parseSalesExchange(converted.sales, converted.payments, converted.invoiceLines);
const choices = { system: 'OuiRésa', fileNames: 'x', accounts: { '706': '706' } };
const run = () => importSales(exchange.sales, exchange.payments, choices, exchange.invoices);

beforeAll(async () => {
	context = await freshDatabase();
	await run();
});
afterAll(() => context.dispose());

describe('sales taken from the products sold', () => {
	it('books what is billed, advances apart', async () => {
		expect(converted.warnings.join(' ')).toMatch(/1 lignes d’acompte/);
		const rows = await revenueRows('2027-01-01', '2027-12-31');
		expect(rows.reduce((sum, row) => sum + row.amountCents, 0)).toBe(20000 + 5200);
		const { _sum } = await db().journalLine.aggregate({
			where: { accountCode: '4191' },
			_sum: { creditCents: true }
		});
		expect(_sum.creditCents).toBe(9000);
		expect((await integrityReport()).findings).toEqual([]);
	});

	it('expects what the order says until something is given back', async () => {
		const open = (await dashboard('2027-06-01')).externalOpen;
		expect(open.map((s) => [s.externalRef, s.remainingCents])).toEqual([
			['C-2', 21000],
			['C-3', 7000]
		]);
		expect(summarise(exchange).unpaid.map((s) => s.reference)).toEqual(['C-2', 'C-3']);
		expect(await orderedRevenue(2027)).toMatchObject({
			orderedCents: 20000 + 30000 + 7000 + 5200,
			invoicedCents: 20000 + 9000 + 5200,
			remainingCents: 28000
		});
	});

	it('adds nothing when the same files come back', async () => {
		const before = await db().salesDocument.count();
		await run();
		expect(await db().salesDocument.count()).toBe(before);
	});
});
