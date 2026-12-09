import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let accountId: number;
let supplier: number;
let customer: number;
let fuel: number;
let services: number;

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
	}).then((c) => c.id);

const expense = (amountCents: number, label = 'Essence') =>
	purchases
		.createPurchase({
			contactId: supplier,
			claimantName: '',
			label,
			supplierRef: '',
			invoiceDate: '2027-03-01',
			dueDate: null,
			amountCents,
			categoryId: fuel,
			needsReview: false
		})
		.then((p) => p.id);

const invoice = async (unitPriceCents: number) => {
	const draft = await sales.createDraft('INVOICE', {
		contactId: customer,
		categoryId: services,
		subject: 'Stage',
		issueDate: '2027-03-01',
		dueDate: null,
		activityStart: '',
		activityEnd: '',
		location: '',
		participants: null,
		minParticipants: null,
		discountBasisPoints: 0,
		notes: '',
		lines: [{ designation: 'Stage', quantityHundredths: 100, unit: 'u', unitPriceCents }]
	});
	return (await sales.issue(draft.id), draft.id);
};

let fitid = 0;
const line = (date: string, amountCents: number, label: string) =>
	db().bankTransaction.create({
		data: { accountId, fitid: `M${++fitid}`, date, amountCents, label }
	});

const purchase = (id: number) =>
	db().purchase.findUniqueOrThrow({ where: { id }, include: { invoicePayments: true } });

beforeAll(async () => {
	context = await freshDatabase();
	accountId = (
		await db().bankAccount.create({
			data: {
				bankId: '1',
				branchId: '1',
				number: '1',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2027-01-01',
				knownSince: '2027-01-01'
			}
		})
	).id;
	supplier = await contact('Chantier naval', 'SUPPLIER');
	customer = await contact('Club voisin', 'CLIENT');
	fuel = (await category('Carburant')).id;
	services = (
		await category((await db().category.findFirstOrThrow({ where: { kind: 'INCOME' } })).label)
	).id;
});
afterAll(() => context.dispose());

describe('an expense paid in several times', () => {
	it('is paid once the payments cover it, each with its own entry', async () => {
		const id = await expense(10000);
		await purchases.payPurchase(id, {
			paymentDate: '2027-03-02',
			paymentMethod: 'CASH',
			amountCents: 4000
		});
		let current = await purchase(id);
		expect(current.paymentDate).toBeNull();
		await expect(
			purchases.payPurchase(id, {
				paymentDate: '2027-03-03',
				paymentMethod: 'CARD',
				amountCents: 7000
			})
		).rejects.toThrow('ne pas dépasser');
		await purchases.payPurchase(id, { paymentDate: '2027-03-03', paymentMethod: 'CARD' });
		current = await purchase(id);
		expect(current.invoicePayments.map((p) => p.amountCents)).toEqual([4000, 6000]);
		expect(current.paymentDate).toBe('2027-03-03');
		expect(await db().journalEntry.count({ where: { sourceType: 'PURCHASE', sourceId: id } })).toBe(
			3
		);
		expect((await integrityReport()).errors).toBe(0);

		await purchases.unpayPurchase(id, current.invoicePayments[1]!.id);
		current = await purchase(id);
		expect(current.paymentDate).toBeNull();
		expect(current.invoicePayments).toHaveLength(1);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('keeps the payments when the amount of a settled expense changes', async () => {
		const id = await expense(5000, 'Peinture');
		await purchases.payPurchase(id, { paymentDate: '2027-03-02', paymentMethod: 'CARD' });
		const before = await purchase(id);
		await purchases.updatePurchase(id, {
			contactId: supplier,
			claimantName: '',
			label: 'Peinture',
			supplierRef: '',
			invoiceDate: '2027-03-01',
			dueDate: null,
			amountCents: 5500,
			categoryId: fuel,
			needsReview: false
		});
		const after = await purchase(id);
		expect(after.invoicePayments.map((p) => p.amountCents)).toEqual([5500]);
		expect(after.invoicePayments[0]!.entryId).not.toBe(before.invoicePayments[0]!.entryId);
		expect(after.paymentDate).toBe('2027-03-02');
		expect((await integrityReport()).errors).toBe(0);
	});
});

describe('bank lines paying one expense in parts', () => {
	it('offers the rest until the lines cover it, and undoes each part', async () => {
		const id = await expense(10000, 'Voile');
		const first = await line('2027-03-10', -4000, 'CARTE CHANTIER NAVAL');
		const second = await line('2027-03-12', -6000, 'VIR CHANTIER NAVAL');
		const key = `purchase:${id}`;

		await expect(bank.reconcile(first.id, [key])).rejects.toThrow('ne correspond pas');
		await bank.reconcile(first.id, [key], false, true);
		let current = await purchase(id);
		expect(current.paymentDate).toBeNull();
		expect(current.invoicePayments.map((p) => p.amountCents)).toEqual([4000]);
		const offered = (await bank.candidates()).find((c) => c.key === key);
		expect(offered?.amountCents).toBe(-6000);

		await bank.reconcile(second.id, [key]);
		current = await purchase(id);
		expect(current.paymentDate).toBe('2027-03-12');
		expect((await bank.candidates()).some((c) => c.key === key)).toBe(false);
		expect((await integrityReport()).errors).toBe(0);

		await bank.undo(first.id);
		current = await purchase(id);
		expect(current.paymentDate).toBeNull();
		expect(current.invoicePayments.map((p) => p.amountCents)).toEqual([6000]);
		expect((await bank.candidates()).find((c) => c.key === key)?.amountCents).toBe(-4000);
		await bank.undo(second.id);
		expect((await purchase(id)).invoicePayments).toHaveLength(0);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('links the card part of an expense also paid in cash, and no more', async () => {
		const id = await expense(10000, 'Gréement');
		await purchases.payPurchase(id, {
			paymentDate: '2027-03-02',
			paymentMethod: 'CASH',
			amountCents: 4000
		});
		await purchases.payPurchase(id, { paymentDate: '2027-03-02', paymentMethod: 'CARD' });
		const key = `purchase:${id}`;
		expect((await bank.candidates()).find((c) => c.key === key)).toMatchObject({
			amountCents: -6000,
			paid: true
		});
		const card = await line('2027-03-02', -6000, 'CARTE GREEMENT');
		const before = await db().journalEntry.count();
		await bank.reconcile(card.id, [key]);
		expect(await db().journalEntry.count()).toBe(before);
		expect((await bank.candidates()).some((c) => c.key === key)).toBe(false);
		await bank.undo(card.id);
		expect((await purchase(id)).invoicePayments).toHaveLength(2);
	});
});

describe('an invoice paid with several means', () => {
	it('stays to collect until the payments cover it', async () => {
		const id = await invoice(10000);
		await sales.payInvoice(id, {
			paymentDate: '2027-03-05',
			paymentMethod: 'CASH',
			amountCents: 3000
		});
		let doc = await db().salesDocument.findUniqueOrThrow({ where: { id } });
		expect(doc.status).toBe('ISSUED');
		await expect(sales.cancelInvoice(id)).rejects.toThrow('non réglée');
		await sales.payInvoice(id, { paymentDate: '2027-03-06', paymentMethod: 'CHEQUE' });
		doc = await db().salesDocument.findUniqueOrThrow({ where: { id } });
		expect(doc.status).toBe('PAID');
		expect(doc.paymentMethod).toBe('CHEQUE');
		expect((await integrityReport()).errors).toBe(0);
		const paid = await db().invoicePayment.findMany({ where: { salesDocumentId: id } });
		await sales.unpayInvoice(id, paid[1]!.id);
		doc = await db().salesDocument.findUniqueOrThrow({ where: { id } });
		expect(doc.status).toBe('ISSUED');
		expect((await integrityReport()).errors).toBe(0);
	});

	it('is paid in parts by two bank lines', async () => {
		const id = await invoice(8000);
		const key = `sale:${id}`;
		const first = await line('2027-03-10', 3000, 'VIR CLUB VOISIN');
		const second = await line('2027-03-11', 5000, 'VIR CLUB VOISIN');
		await bank.reconcile(first.id, [key], false, true);
		expect((await bank.candidates()).find((c) => c.key === key)?.amountCents).toBe(5000);
		await bank.reconcile(second.id, [key]);
		expect((await db().salesDocument.findUniqueOrThrow({ where: { id } })).status).toBe('PAID');
		await expect(sales.unpayInvoice(id)).rejects.toThrow('rapproché');
		expect((await integrityReport()).errors).toBe(0);
	});

	it('is told when a payment has lost its entry', async () => {
		const id = await expense(2000, 'Corde');
		await purchases.payPurchase(id, { paymentDate: '2027-03-04', paymentMethod: 'CARD' });
		const payment = await db().invoicePayment.findFirstOrThrow({ where: { purchaseId: id } });
		await db().invoicePayment.update({ where: { id: payment.id }, data: { entryId: 999999 } });
		const found = (await integrityReport()).findings.map((f) => f.code);
		expect(found).toContain('payment-entry');
	});
});
