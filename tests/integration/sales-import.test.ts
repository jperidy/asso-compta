import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { parseSalesExchange } from '#lib/domain/sales-import';
import { integrityReport } from '#lib/server/services/integrity';
import { receivedByMethod, revenueRows } from '#lib/server/services/revenue';
import { importSales, reclassifyInvoice, savedAccounts } from '#lib/server/services/sales-import';
import { cancelInvoice, payInvoice } from '#lib/server/services/sales';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const salesFile = [
	'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
	'C1;02/03/2027;Alice Martin;a@example.org;Stage;1;160;70615000;stage;20/04/2027;24/04/2027;F1',
	'C1;02/03/2027;Alice Martin;a@example.org;Carte membre;1;15;70670000;cotisation;;;F1',
	'C2;05/03/2027;Bob Durand;;Location;2;30,50;70660000;materiel;;;F2'
].join('\n');
const paymentsFile = [
	'Commande;Facture;Date;Mode;Détail;Montant;Référence',
	'C1;F1;02/03/2027;Carte bancaire;en ligne;100;',
	'C1;F1;02/03/2027;Chèque vacances;;75;'
].join('\n');
const choices = {
	system: 'Billetterie',
	fileNames: 'commandes.csv',
	accounts: { '70615000': '706', '70670000': '756', '70660000': '707' }
};

const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

describe('import of sales from an outside tool', () => {
	it('creates invoices, books the revenue by account and records the payments', async () => {
		const { sales, payments } = parseSalesExchange(salesFile, paymentsFile);
		const result = await importSales(sales, payments, choices);
		expect(result).toMatchObject({ created: 2, skipped: 0, paymentsAdded: 2, totalCents: 23600 });

		const first = await db().salesDocument.findFirstOrThrow({
			where: { externalRef: 'C1' },
			include: { lines: true, contact: true }
		});
		expect(first).toMatchObject({ status: 'PAID', totalCents: 17500, externalInvoiceRefs: 'F1' });
		expect(first.contact.name).toBe('Alice Martin');
		expect(first.lines.map((line) => line.accountCode).sort()).toEqual(['706', '756']);
		const second = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C2' } });
		expect(second.status).toBe('ISSUED');

		expect(await balance('706')).toBe(-16000);
		expect(await balance('756')).toBe(-1500);
		expect(await balance('707')).toBe(-6100);
		expect(await balance('411')).toBe(6100);
		expect(await balance('512')).toBe(10000);
		expect(await balance('5118')).toBe(7500);
		expect(await db().salesPayment.count({ where: { documentId: first.id } })).toBe(2);
		expect((await integrityReport()).findings).toEqual([]);
	});

	it('remembers the account chosen for each code of the tool', async () => {
		const saved = await savedAccounts('Billetterie');
		expect(Object.fromEntries(saved)).toEqual(choices.accounts);
		expect((await savedAccounts('Autre outil')).size).toBe(0);
	});

	it('imports the same files again without duplicating anything', async () => {
		const { sales, payments } = parseSalesExchange(salesFile, paymentsFile);
		const result = await importSales(sales, payments, choices);
		expect(result).toMatchObject({ created: 0, skipped: 2, paymentsAdded: 0, paymentsSkipped: 2 });
		expect(await balance('411')).toBe(6100);
		expect(await balance('512')).toBe(10000);
		expect(await balance('5118')).toBe(7500);
	});

	it('adds a later payment and settles the order', async () => {
		const later = `${paymentsFile}\nC2;F2;10/03/2027;Espèces;;61;`;
		const { sales, payments } = parseSalesExchange(salesFile, later);
		const result = await importSales(sales, payments, choices);
		expect(result.paymentsAdded).toBe(1);
		const second = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C2' } });
		expect(second).toMatchObject({
			status: 'PAID',
			paymentDate: '2027-03-10',
			paymentMethod: 'CASH'
		});
	});

	it('keeps a payment without order, then attaches it when the order arrives', async () => {
		const orphan =
			'Commande;Facture;Date;Mode;Détail;Montant;Référence\nC3;F4;11/03/2027;Virement;;50;';
		await importSales([], parseSalesExchange(salesFile, orphan).payments, choices);
		expect(await db().salesPayment.count({ where: { documentId: null } })).toBe(1);

		const withOrder = `${salesFile}\nC3;11/03/2027;Carl Petit;;Stage;1;50;70615000;stage;;;F4`;
		const { sales, payments } = parseSalesExchange(withOrder, orphan);
		await importSales(sales, payments, choices);
		expect(await db().salesPayment.count({ where: { documentId: null } })).toBe(0);
		const third = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C3' } });
		expect(third.status).toBe('PAID');
		expect(await balance('411')).toBe(0);
		expect((await integrityReport()).findings).toEqual([]);
	});

	it('books on the bank a voucher already matched with its ANCV transfer before its order arrived', async () => {
		const orphan =
			'Commande;Facture;Date;Mode;Détail;Montant;Référence\nC6;F7;12/03/2028;Chèque vacances;;40;';
		await importSales([], parseSalesExchange(salesFile, orphan).payments, choices);
		const account = await db().bankAccount.create({
			data: {
				bankId: 'b',
				branchId: 'g',
				number: 'ancv',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2027-01-01',
				knownSince: '2027-01-01'
			}
		});
		const transfer = await db().bankTransaction.create({
			data: {
				accountId: account.id,
				fitid: 'ancv1',
				date: '2027-04-01',
				amountCents: 3900,
				label: 'ANCV'
			}
		});
		await db().salesPayment.updateMany({
			where: { documentId: null },
			data: { transactionId: transfer.id }
		});
		const [waiting, bank] = [await balance('5118'), await balance('512')];

		const withOrder = `${salesFile}\nC6;12/03/2028;Dan Morel;;Stage;1;40;70615000;stage;;;F7`;
		const { sales, payments } = parseSalesExchange(withOrder, orphan);
		await importSales(sales, payments, choices);
		expect(await balance('5118')).toBe(waiting);
		expect(await balance('512')).toBe(bank + 4000);
		const payment = await db().salesPayment.findFirstOrThrow({
			where: { transactionId: transfer.id }
		});
		expect(payment.inHand).toBe(false);
	});

	it('keeps the books balanced for a part payment and for an overpayment', async () => {
		const orders = [
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures',
			'C4;12/03/2027;Eva Roux;;Stage;1;100;70615000;;;;F5',
			'C5;12/03/2027;Fred Roy;;Stage;1;100;70615000;;;;F6'
		].join('\n');
		const received = [
			'Commande;Facture;Date;Mode;Détail;Montant;Référence',
			'C4;F5;12/03/2027;Chèque;;40;',
			'C5;F6;12/03/2027;Chèque;;120;'
		].join('\n');
		const { sales, payments } = parseSalesExchange(orders, received);
		await importSales(sales, payments, choices);
		const part = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C4' } });
		const over = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C5' } });
		expect([part.status, over.status]).toEqual(['ISSUED', 'PAID']);
		expect((await integrityReport()).findings).toEqual([]);
	});

	it('needs a chart account for every code and writes nothing otherwise', async () => {
		const { sales } = parseSalesExchange(
			'Commande;Date;Client;Email;Libellé;Quantité;Prix unitaire;Compte;Type;Début;Fin;Factures\nC8;05/03/2027;Dana;;Stage;1;10;70615000;;;;',
			''
		);
		await expect(importSales(sales, [], { ...choices, accounts: {} })).rejects.toThrow(/compte/);
		await expect(
			importSales(sales, [], { ...choices, accounts: { '70615000': '99999' } })
		).rejects.toThrow(/inconnus/);
		expect(await db().salesDocument.count({ where: { externalRef: 'C8' } })).toBe(0);
	});

	it('reports revenue by product type and money received by method', async () => {
		const rows = await revenueRows('2027-01-01', '2027-12-31');
		const stage = rows.filter((row) => row.productType === 'stage');
		expect(stage.reduce((sum, row) => sum + row.amountCents, 0)).toBe(16000 + 5000);
		expect(rows.find((row) => row.designation === 'Carte membre')).toMatchObject({
			accountCode: '756',
			amountCents: 1500
		});
		const received = await receivedByMethod('2027-03-01', '2027-03-31');
		expect(received.find((item) => item.method === 'HOLIDAY_VOUCHER')?.totalCents).toBe(7500);
	});

	it('refuses to change an external sale from the application', async () => {
		const sale = await db().salesDocument.findFirstOrThrow({ where: { externalRef: 'C1' } });
		await expect(cancelInvoice(sale.id)).rejects.toThrow(/Billetterie/);
		await expect(
			payInvoice(sale.id, { paymentDate: '2027-03-12', paymentMethod: 'CASH' })
		).rejects.toThrow(/Billetterie/);
	});

	it('classifies an imported line again, reposts it and keeps it after a new import', async () => {
		const invoice = await db().salesDocument.findFirstOrThrow({
			where: { externalRef: 'F1', kind: 'INVOICE' },
			include: { lines: true }
		});
		const line = invoice.lines.find((item) => item.accountCode === '756')!;
		await expect(
			reclassifyInvoice(invoice.id, [{ lineId: line.id, accountCode: '512', axisValueId: null }])
		).rejects.toThrow(/classe 7/);
		const before = { other: await balance('756'), main: await balance('706') };
		await reclassifyInvoice(invoice.id, [
			{ lineId: line.id, accountCode: '706', axisValueId: null }
		]);
		expect(await balance('756')).toBe(before.other + 1500);
		expect(await balance('706')).toBe(before.main - 1500);
		expect((await db().salesLine.findUniqueOrThrow({ where: { id: line.id } })).modified).toBe(
			true
		);
		const { sales, payments } = parseSalesExchange(salesFile, paymentsFile);
		await importSales(sales, payments, choices);
		expect(await balance('706')).toBe(before.main - 1500);
		expect((await db().salesLine.findUniqueOrThrow({ where: { id: line.id } })).accountCode).toBe(
			'706'
		);
		expect((await integrityReport()).errors).toBe(0);
	});
});
