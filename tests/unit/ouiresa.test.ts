import { describe, expect, it } from 'vitest';
import { convertOuiresa } from '#lib/domain/connectors/ouiresa';
import { parseSalesExchange, summarise } from '#lib/domain/sales-import';
import {
	ouiresaDetails,
	ouiresaDetailsHeader,
	ouiresaOrders,
	ouiresaPayments
} from '../fixtures/ouiresa';

const files = { orders: ouiresaOrders, details: ouiresaDetails, payments: ouiresaPayments };

describe('OuiRésa connector', () => {
	it('turns the three exports into the standard format', () => {
		const { sales, payments, warnings } = convertOuiresa(files);
		const exchange = parseSalesExchange(sales, payments);
		expect(exchange.rejected).toEqual([]);
		expect(exchange.sales.map((sale) => [sale.reference, sale.customer, sale.totalCents])).toEqual([
			['C-1', 'MARTIN ALICE', 17500],
			['C-2', 'Ecole du port', 6100]
		]);
		expect(exchange.sales[0]!.lines.map((line) => line.accountCode)).toEqual([
			'70615000',
			'70670000'
		]);
		expect(exchange.sales[0]!.lines[0]).toMatchObject({
			serviceStart: '2027-07-05',
			serviceEnd: '2027-07-09'
		});
		expect(exchange.sales[0]!.invoices).toEqual(['F-1']);
		expect(
			exchange.payments.map((payment) => [
				payment.method,
				payment.methodDetail,
				payment.amountCents
			])
		).toEqual([
			['CARD', 'Au comptoir', 10000],
			['CARD', 'En ligne', 7500],
			['TRANSFER', '', 4000]
		]);
		expect(warnings).toEqual([]);
	});

	it('warns when a total line, an order total or a balance does not add up', () => {
		const broken = ouiresaPayments.replace('100,00;40,00;75,00', '100,00;41,00;75,00');
		const { warnings } = convertOuiresa({ ...files, payments: broken });
		expect(warnings.some((warning) => warning.includes('Virement bancaire'))).toBe(true);
		const wrongTotal = ouiresaOrders.replaceAll('175,00;0,00', '180,00;0,00');
		expect(convertOuiresa({ ...files, orders: wrongTotal }).warnings.join(' ')).toMatch(
			/lignes ne font pas/
		);
	});

	it('summarises like the tool does', () => {
		const { sales, payments } = convertOuiresa(files);
		const summary = summarise(parseSalesExchange(sales, payments));
		expect(summary.salesCents).toBe(23600);
		expect(summary.paymentsCents).toBe(21500);
		expect(summary.unpaid.map((sale) => sale.reference)).toEqual(['C-2']);
	});

	it('names the missing column', () => {
		expect(() => convertOuiresa({ ...files, orders: 'Autre\n1' })).toThrow(/Colonne manquante/);
		expect(() =>
			convertOuiresa({ ...files, payments: 'Date de règlement;Facture;Commande\n' })
		).toThrow(/mode de paiement/);
	});

	it('keeps deposits apart from revenue and checks the total line', () => {
		const details = [
			ouiresaDetailsHeader,
			'F-1;C-1;28/01/2027;;70100000;Vente;90,00;0,00',
			';;;;TOTAUX;;91,00;0,00'
		].join('\n');
		const { invoiceLines, warnings } = convertOuiresa({ ...files, details });
		expect(invoiceLines).toContain('F-1;C-1;28/01/2027;4191;90,00');
		expect(warnings.join(' ')).toMatch(/acompte/);
		expect(warnings.join(' ')).toMatch(/TOTAUX annonce 91,00/);
	});

	it('refuses another of the exports that share the file name', () => {
		const details = 'Libellé;Compte;Qté;HT;Total TTC\nStage;706;1;10;10';
		expect(() => convertOuiresa({ ...files, details })).toThrow(/Produits vendus détails/);
	});
});
