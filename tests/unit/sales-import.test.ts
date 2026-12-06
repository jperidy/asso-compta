import { describe, expect, it } from 'vitest';
import { parseSalesExchange, suggestAccount, summarise } from '#lib/domain/sales-import';

const header =
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures';
const paymentHeader = 'Commande;Facture;Date;Mode;Détail;Montant;Référence';

const sales = [
	header,
	'C1;02/03/2027;Alice Martin;a@example.org;Stage;1;160,00;70615000;stage;20/04/2027;24/04/2027;F1',
	'C1;02/03/2027;Alice Martin;a@example.org;Carte membre;1;15;70670000;cotisation;;;F1 F2',
	'C2;2027-03-05;Bob Durand;;Location;2;30,50;70660000;materiel;;;F3'
].join('\n');

describe('sales exchange format', () => {
	it('groups lines by order and totals them', () => {
		const { sales: parsed, rejected } = parseSalesExchange(sales, '');
		expect(rejected).toEqual([]);
		expect(parsed.map((sale) => [sale.reference, sale.totalCents, sale.lines.length])).toEqual([
			['C1', 17500, 2],
			['C2', 6100, 1]
		]);
		expect(parsed[0]!.invoices).toEqual(['F1', 'F2']);
		expect(parsed[0]!.lines[0]).toMatchObject({
			serviceStart: '2027-04-20',
			serviceEnd: '2027-04-24'
		});
		expect(parsed[1]!.date).toBe('2027-03-05');
	});

	it('refuses an order whose lines disagree and reports unreadable lines', () => {
		const content = [
			header,
			'C1;02/03/2027;Alice;;Stage;1;160;7061;;;;',
			'C1;03/03/2027;Alice;;Autre;1;5;7061;;;;',
			'C2;02/03/2027;Bob;;Stage;un;5;7061;;;;',
			';02/03/2027;Carl;;Stage;1;5;7061;;;;'
		].join('\n');
		const { sales: parsed, rejected } = parseSalesExchange(content, '');
		expect(parsed).toEqual([]);
		expect(rejected).toHaveLength(3);
	});

	it('numbers identical payments so that none is lost or counted twice', () => {
		const payments = [
			paymentHeader,
			'C1;F1;02/03/2027;Carte bancaire;en ligne;100;',
			'C1;F1;02/03/2027;carte bancaire;en ligne;100;',
			'C1;F2;03/03/2027;Chèque vacances;;75,00;',
			'C1;F2;03/03/2027;Troc;;5;',
			'C1;F2;03/03/2027;Espèces;;0;'
		].join('\n');
		const { payments: parsed, rejected } = parseSalesExchange(sales, payments);
		expect(parsed.map((payment) => [payment.method, payment.amountCents])).toEqual([
			['CARD', 10000],
			['CARD', 10000],
			['HOLIDAY_VOUCHER', 7500]
		]);
		expect(new Set(parsed.map((payment) => payment.key)).size).toBe(3);
		expect(rejected).toHaveLength(2);
	});

	it('summarises what is unpaid, overpaid or without an order', () => {
		const payments = [
			paymentHeader,
			'C1;F1;02/03/2027;Carte bancaire;;175;',
			'C2;F3;05/03/2027;Espèces;;70;',
			'C9;F9;05/03/2027;Espèces;;10;'
		].join('\n');
		const summary = summarise(parseSalesExchange(sales, payments));
		expect(summary.salesCents).toBe(23600);
		expect(summary.paymentsCents).toBe(25500);
		expect(summary.unpaid).toEqual([]);
		expect(summary.overpaid.map((sale) => sale.reference)).toEqual(['C2']);
		expect(summary.orphanPayments).toHaveLength(1);
		expect(summary.accounts[0]).toMatchObject({ code: '70615000', totalCents: 16000 });
	});

	it('suggests an account only when the chart has exactly that code', () => {
		const chart = new Set(['706', '7061']);
		expect(suggestAccount(' 7061', chart)).toBe('7061');
		expect(suggestAccount('70615000', chart)).toBe('');
	});
});
