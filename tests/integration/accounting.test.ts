import { costingData, saveSubmittedCosting } from '#lib/server/costing-page';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { db } from '#lib/server/db';
import { accountantArchive } from '#lib/server/exports/accounting';
import { salesPdf } from '#lib/server/pdf/sales-document';
import { attach, readAttachment } from '#lib/server/services/attachments';
import { dashboard } from '#lib/server/services/dashboard';
import { importExpenses } from '#lib/server/services/expense-import';
import { saveContact } from '#lib/server/services/directory';
import { listPeriods } from '#lib/server/services/ledger';
import * as operations from '#lib/server/services/operations';
import * as products from '#lib/server/services/products';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { parseExpenseExport } from '#lib/domain/expense-import';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let client: number;
let fuel: number;
let income: number;

const contact = (name: string, kind: 'SUPPLIER' | 'CLIENT') =>
	saveContact({
		name,
		kind,
		attention: '',
		address: '',
		zipCode: '',
		city: '',
		email: '',
		phone: '',
		siret: '',
		iban: '',
		notes: '',
		defaultCategoryId: null
	});

beforeAll(async () => {
	context = await freshDatabase();
	supplier = (await contact('Station du port', 'SUPPLIER')).id;
	client = (await contact('École des Mouettes', 'CLIENT')).id;
	fuel = (await category('Carburant')).id;
	income = (await category('Prestations de services')).id;
});
afterAll(() => context.dispose());

const balanceOf = async (account: string) => {
	const sum = await db().journalLine.aggregate({
		where: { accountCode: account },
		_sum: { debitCents: true, creditCents: true }
	});
	return (sum._sum.debitCents ?? 0) - (sum._sum.creditCents ?? 0);
};

const purchase = (overrides = {}) => ({
	contactId: supplier,
	claimantName: '',
	label: 'Essence',
	supplierRef: '',
	invoiceDate: '2027-03-01',
	dueDate: null,
	amountCents: 10000,
	categoryId: fuel,
	needsReview: false,
	...overrides
});

const sale = (overrides = {}) => ({
	contactId: client,
	categoryId: income,
	subject: 'Journée voile',
	issueDate: '2027-04-01',
	dueDate: null,
	activityStart: '',
	activityEnd: '',
	location: '',
	participants: 10,
	minParticipants: 8,
	discountBasisPoints: 0,
	notes: '',
	lines: [
		{
			designation: 'Initiation',
			quantityHundredths: 1000,
			unit: 'participant',
			unitPriceCents: 2000
		}
	],
	...overrides
});

describe('purchases', () => {
	it('keeps invoice and payment dates apart and corrects by reversal', async () => {
		const created = await purchases.createPurchase(purchase());
		expect(created.number).toBe('2027-0001');
		expect(await balanceOf('401')).toBe(-10000);

		await purchases.payPurchase(created.id, {
			paymentDate: '2027-03-15',
			paymentMethod: 'TRANSFER'
		});
		expect(await balanceOf('401')).toBe(0);
		expect(await balanceOf('512')).toBe(-10000);
		await expect(
			purchases.payPurchase(created.id, { paymentDate: '2027-03-16', paymentMethod: 'CASH' })
		).rejects.toThrow(/déjà payée/);

		await purchases.updatePurchase(created.id, purchase({ amountCents: 12000 }));
		expect(await balanceOf('6061')).toBe(12000);
		expect(await balanceOf('512')).toBe(-12000);

		await purchases.unpayPurchase(created.id);
		expect(await balanceOf('512')).toBe(0);
		await purchases.cancelPurchase(created.id);
		expect(await balanceOf('6061')).toBe(0);
		expect(await balanceOf('401')).toBe(0);
		await expect(purchases.updatePurchase(created.id, purchase())).rejects.toThrow(/annulée/);
		expect(await db().journalEntry.count()).toBeGreaterThan(4);
	});

	it('books expense claims and refuses a closed year', async () => {
		await purchases.createPurchase(
			purchase({ contactId: null, claimantName: 'Camille', amountCents: 500 }),
			{ paymentDate: '2027-03-02', paymentMethod: 'CASH' }
		);
		expect(await balanceOf('467')).toBe(0);
		expect(await balanceOf('53')).toBe(-500);

		const year = await db().fiscalYear.findFirstOrThrow({ where: { label: '2027' } });
		await db().fiscalYear.update({ where: { id: year.id }, data: { closed: true } });
		await expect(purchases.createPurchase(purchase())).rejects.toThrow(/clôturé/);
		await db().fiscalYear.update({ where: { id: year.id }, data: { closed: false } });
		await expect(purchases.createPurchase(purchase({ amountCents: 0 }))).rejects.toThrow(/nul/);
		await expect(purchases.createPurchase(purchase({ contactId: null }))).rejects.toThrow(
			/fournisseur/
		);
	});

	it('stores attachments after checking their real type', async () => {
		const { id } = await purchases.createPurchase(purchase({ needsReview: true }));
		await expect(attach({ purchaseId: id }, new File(['<html>'], 'a.pdf'))).rejects.toThrow(
			/Formats/
		);
		await attach({ purchaseId: id }, new File(['%PDF-1.7 test'], '../facture.pdf'));
		const stored = await db().attachment.findFirstOrThrow({ where: { purchaseId: id } });
		expect(stored.fileName).not.toContain('/');
		expect((await readAttachment(stored.id))?.content!.toString()).toContain('%PDF');
		expect(await readAttachment(999)).toBeNull();

		const tasks = await dashboard();
		expect(tasks.toPay.map((p) => p.id)).toContain(id);
		expect(tasks.toReview.map((p) => p.id)).toContain(id);
		expect(tasks.missingFiles.map((p) => p.id)).not.toContain(id);
	});
});

describe('sales', () => {
	it('takes a quote to a paid invoice', async () => {
		await sales.setSequenceStart('QUOTE', '2027', 13);
		const quote = await sales.createDraft('QUOTE', sale());
		expect(quote.totalCents).toBe(20000);
		expect(quote.dueDate).toBe('2027-05-01');
		await sales.updateDraft(quote.id, sale({ discountBasisPoints: 1000 }));
		await sales.issue(quote.id);
		expect((await sales.getSale(quote.id))?.number).toBe('D2027-0013');
		await expect(sales.updateDraft(quote.id, sale())).rejects.toThrow();
		await expect(sales.setSequenceStart('QUOTE', '2027', 1)).rejects.toThrow(/commencé/);
		await sales.answerQuote(quote.id, true);
		expect((await sales.listSales('QUOTE'))[0]?.status).toBe('ACCEPTED');

		const invoice = await sales.invoiceFromQuote(quote.id);
		expect(invoice.totalCents).toBe(18000);
		await sales.issue(invoice.id);
		expect(await balanceOf('411')).toBe(18000);
		expect(await balanceOf('706')).toBe(-18000);
		await sales.payInvoice(invoice.id, { paymentDate: invoice.issueDate, paymentMethod: 'CHEQUE' });
		expect(await balanceOf('411')).toBe(0);
		await sales.unpayInvoice(invoice.id);
		expect(await balanceOf('411')).toBe(18000);

		const creditNote = await sales.cancelInvoice(invoice.id);
		expect(await balanceOf('411')).toBe(0);
		expect(await balanceOf('706')).toBe(0);
		expect((await sales.getSale(creditNote.id))?.number).toMatch(/^A\d{4}-0001$/);

		const pdf = await salesPdf(quote.id);
		expect(pdf.content.subarray(0, 4).toString()).toBe('%PDF');
		expect(pdf.fileName).toBe('D2027-0013.pdf');
		expect((await salesPdf(creditNote.id)).content.length).toBeGreaterThan(1000);
		await expect(salesPdf(9999)).rejects.toThrow(/introuvable/);
	});

	it('never returns internal pricing unless asked', async () => {
		const quote = await sales.createDraft('QUOTE', sale());
		await sales.saveCosting(quote.id, '{"secret":1}');
		expect(await sales.getSale(quote.id)).not.toHaveProperty('costing');
		expect((await sales.listSales('QUOTE')).some((row) => 'costing' in row)).toBe(false);
		expect((await dashboard()).drafts.some((row) => 'costing' in row)).toBe(false);
		expect(await sales.getCosting(quote.id)).toBe('{"secret":1}');
		await sales.deleteDraft(quote.id);
	});

	it('frees the quote when its draft invoice is deleted', async () => {
		const quote = await sales.createDraft('QUOTE', sale());
		await sales.issue(quote.id);
		const invoice = await sales.invoiceFromQuote(quote.id);
		await sales.deleteDraft(invoice.id);
		expect((await sales.getSale(quote.id))?.status).toBe('ACCEPTED');
	});

	it('refuses to issue a negative invoice', async () => {
		const negative = {
			designation: 'Remboursement',
			quantityHundredths: 100,
			unit: 'forfait',
			unitPriceCents: -500
		};
		const draft = await sales.createDraft(
			'INVOICE',
			sale({ issueDate: '2027-12-01', lines: [negative] })
		);
		await expect(sales.issue(draft.id)).rejects.toThrow(/positif/);
		await sales.deleteDraft(draft.id);
	});

	it('keeps invoice numbering chronological and protects issued documents', async () => {
		const early = await sales.createDraft('INVOICE', sale({ issueDate: '2026-01-02' }));
		await expect(sales.issue(early.id)).rejects.toThrow(/chronologique/);
		await sales.deleteDraft(early.id);
		await expect(sales.createDraft('INVOICE', sale({ lines: [] }))).rejects.toThrow(/ligne/);
		await expect(
			sales.createDraft('INVOICE', sale({ discountBasisPoints: 20000 }))
		).rejects.toThrow(/remise/);
		const draft = await sales.createDraft('INVOICE', sale({ issueDate: '2028-01-02' }));
		expect((await salesPdf(draft.id)).fileName).toBe(`brouillon-${draft.id}.pdf`);
		await expect(sales.answerQuote(draft.id, true)).rejects.toThrow();
		expect((await dashboard()).drafts).toHaveLength(1);
	});
});

describe('quote steps', () => {
	const line = (designation: string, cents: number) => ({
		designation,
		quantityHundredths: 200,
		unit: 'séance',
		unitPriceCents: cents
	});

	it('starts empty, then takes lines and pricing step by step', async () => {
		const draft = await sales.createDraft('QUOTE', sale({ lines: [] }));
		expect(draft.totalCents).toBe(0);
		await expect(sales.issue(draft.id)).rejects.toThrow(/produit/);
		await expect(sales.createDraft('INVOICE', sale({ lines: [] }))).rejects.toThrow(/ligne/);

		await sales.setDraftLines(draft.id, [line('Voile', 5000), line('Kayak', 3000)]);
		expect((await sales.getSale(draft.id))?.totalCents).toBe(16000);
		await sales.setDraftPricing(draft.id, {
			discountBasisPoints: 1000,
			participants: 12,
			minParticipants: 8
		});
		expect((await sales.getSale(draft.id))?.totalCents).toBe(14400);
		await expect(
			sales.setDraftPricing(draft.id, {
				discountBasisPoints: 0,
				participants: 5,
				minParticipants: 8
			})
		).rejects.toThrow(/effectif/);
		await expect(
			sales.setDraftPricing(draft.id, {
				discountBasisPoints: 20000,
				participants: null,
				minParticipants: null
			})
		).rejects.toThrow(/remise/);

		await sales.updateDraftDetails(draft.id, {
			...sale(),
			subject: 'Autre objet'
		});
		const saved = await sales.getSale(draft.id);
		expect(saved?.subject).toBe('Autre objet');
		expect(saved?.lines).toHaveLength(2);
		expect(saved?.totalCents).toBe(14400);

		await sales.issue(draft.id);
		await expect(sales.setDraftLines(draft.id, [])).rejects.toThrow();
	});

	it('copies products into quotes, so that a new price only reaches the next ones', async () => {
		const product = await products.createProduct({
			name: 'Stage',
			unit: 'participant',
			unitPriceCents: 4000
		});
		await expect(
			products.createProduct({ name: 'Stage', unit: 'heure', unitPriceCents: 1 })
		).rejects.toThrow(/déjà/);
		const quote = await sales.createDraft('QUOTE', sale({ lines: [] }));
		await sales.setDraftLines(quote.id, [
			{
				designation: product.name,
				quantityHundredths: 100,
				unit: product.unit,
				unitPriceCents: product.unitPriceCents
			}
		]);
		await products.updateProduct(product.id, {
			name: 'Stage',
			unit: 'participant',
			unitPriceCents: 4500,
			active: true
		});
		expect((await sales.getSale(quote.id))?.lines[0]?.unitPriceCents).toBe(4000);
		expect((await products.getProduct(product.id))?.unitPriceCents).toBe(4500);

		expect(
			await products.keepAsProduct({ name: 'Nouveau', unit: 'heure', unitPriceCents: 900 })
		).toBe('created');
		expect(
			await products.keepAsProduct({ name: 'Nouveau', unit: 'forfait', unitPriceCents: 1200 })
		).toBe('updated');
		await products.updateProduct(product.id, {
			name: 'Stage',
			unit: 'participant',
			unitPriceCents: 4500,
			active: false
		});
		expect((await products.listProducts(true)).map((p) => p.name)).toEqual(['Nouveau']);
		await products.deleteProduct(product.id);
		expect((await products.listProducts()).map((p) => p.name)).toEqual(['Nouveau']);
	});
});

describe('operations, exports and import', () => {
	it('records income and cash movements', async () => {
		const input = { date: '2027-05-01', label: 'Don', amountCents: 3000, method: 'CASH' as const };
		await operations.recordIncome(input, (await category('Dons')).id);
		await operations.recordCashDeposit(input);
		await operations.recordCashWithdrawal(input);
		await expect(operations.recordIncome(input, fuel)).rejects.toThrow(/recette/);
		await expect(operations.recordCashDeposit({ ...input, amountCents: -1 })).rejects.toThrow();
		const [latest] = await operations.listOperations();
		await operations.cancelOperation(latest!.sourceId);
		expect((await operations.listOperations()).some((entry) => entry.reversedBy)).toBe(true);
	});

	it('produces an archive whose ledger is balanced and numbered without gaps', async () => {
		const year = await db().fiscalYear.findFirstOrThrow({ where: { label: '2027' } });
		const archive = await accountantArchive(year.id);
		const files = unzipSync(archive.content);
		expect(Object.keys(files)).toContain('000000000FEC20271231.txt');
		expect(Object.keys(files).some((name) => name.startsWith('justificatifs/'))).toBe(true);
		expect(
			Object.keys(files).some((name) => /^inventaire-des-immobilisations-.*\.xlsx$/.test(name))
		).toBe(true);
		expect(strFromU8(files['balance.csv']!)).toContain('6061');
		const total = (key: 'debitCents' | 'creditCents') =>
			archive.rows.reduce((sum, row) => sum + row[key], 0);
		expect(total('debitCents')).toBe(total('creditCents'));
		const numbers = [...new Set(archive.rows.map((row) => Number(row.number)))];
		expect(numbers).toEqual(numbers.map((_, index) => index + 1));
	});
});

describe('expense import', () => {
	it('creates purchases and suppliers once', async () => {
		const { expenses } = parseExpenseExport(
			[
				'Numéro;Date;Montant;Tiers;Catégories;Sous-catégorie;Mode paiement;Ref. Paiement;Commentaire',
				'0;05/01/2029;-17,50;station du port;F;essence;Virement;07/01/2029;Plein',
				'1;06/01/2029;-12,00;Camille;F;essence;Carte bancaire;;Avance'
			].join('\n'),
			'2029-02-01'
		);
		const choices = { categories: { 'F / essence': fuel }, reimbursed: ['Camille'] };
		expect(await importExpenses(expenses, choices)).toEqual({ created: 2, skipped: 0 });
		expect(await importExpenses(expenses, choices)).toEqual({ created: 0, skipped: 2 });
		const created = await purchases.listPurchases({ from: '2029-01-01', to: '2029-12-31' });
		expect(created.map((p) => p.contactId ?? p.claimantName)).toEqual(['Camille', supplier]);
		expect(created[0]).toMatchObject({ paymentDate: null, needsReview: true });
	});
});

describe('price control', () => {
	it('itemises expenses and still reads older calculations', async () => {
		const quote = (await sales.listSales('QUOTE'))[0]!;
		await sales.saveCosting(
			quote.id,
			'{"staff":[],"equipmentDays":0,"expensesCents":500,"subcontractingCents":0}'
		);
		expect((await costingData(quote.id)).input?.expenses).toMatchObject({ fuel: 500, other: 0 });
		const data = new FormData();
		data.set('equipmentDays', '');
		data.set('travel', '12,50');
		await saveSubmittedCosting(quote.id, data, { access: 'ventes:read' });
		expect((await costingData(quote.id)).input?.expenses.travel).toBe(0);
		await saveSubmittedCosting(quote.id, data, { access: 'ventes:write' });
		expect((await costingData(quote.id)).input?.expenses).toMatchObject({ fuel: 0, travel: 1250 });
		data.set('travel', '20');
		await saveSubmittedCosting(quote.id, data, { access: 'administration:write,ventes:write' });
		expect((await costingData(quote.id)).input?.expenses.travel).toBe(2000);
	});
});

describe('periods offered by the filters', () => {
	it('lists the current year even before anything is posted, without storing it', async () => {
		const before = await db().fiscalYear.count();
		const labels = (await listPeriods('2035-06-01')).map((period) => period.label);
		expect(labels[0]).toBe('2035');
		expect(await db().fiscalYear.count()).toBe(before);
	});
});
