import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let client: number;
let income: number;

beforeAll(async () => {
	context = await freshDatabase();
	client = (
		await saveContact({
			name: 'Ecole',
			kind: 'CLIENT',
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
		})
	).id;
	income = (await category('Prestations de services')).id;
});
afterAll(() => context.dispose());

const quoteOf = async (unitPriceCents = 20000) => {
	const quote = await sales.createDraft('QUOTE', {
		contactId: client,
		categoryId: income,
		subject: 'Stage',
		issueDate: '2026-03-01',
		dueDate: null,
		activityStart: '',
		activityEnd: '',
		location: '',
		participants: null,
		minParticipants: null,
		discountBasisPoints: 0,
		notes: '',
		lines: [{ designation: 'Stage', quantityHundredths: 100, unit: 'forfait', unitPriceCents }]
	});
	await sales.issue(quote.id);
	return quote.id;
};

const balanceOf = async (code: string) => {
	const lines = await db().journalLine.findMany({ where: { accountCode: code } });
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

const cheque = { paymentDate: '2026-03-05', paymentMethod: 'CHEQUE' as const };

describe('deposits on a quote', () => {
	it('keeps the money as an advance, refusing more than the quote', async () => {
		const id = await quoteOf();
		await sales.payDeposit(id, { ...cheque, amountCents: 5000 });
		expect(await balanceOf('4191')).toBe(-5000);
		expect(await balanceOf('512')).toBe(5000);
		await expect(sales.payDeposit(id, { ...cheque, amountCents: 16000 })).rejects.toThrow(
			'ne pas dépasser'
		);
		const [payment] = await db().invoicePayment.findMany({ where: { salesDocumentId: id } });
		await sales.unpayDeposit(id, payment!.id);
		expect(await balanceOf('4191')).toBe(0);
	});

	it('is taken over by the invoice, which then asks for the rest', async () => {
		const id = await quoteOf();
		await sales.payDeposit(id, { ...cheque, amountCents: 5000 });
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		expect(await balanceOf('4191')).toBe(0);
		expect(await balanceOf('411')).toBe(15000);
		const issued = await sales.getSale(invoice.id);
		expect(issued?.status).toBe('ISSUED');
		expect(issued?.invoicePayments.map((p) => p.amountCents)).toEqual([5000]);
		await sales.payInvoice(invoice.id, { ...cheque });
		expect((await sales.getSale(invoice.id))?.status).toBe('PAID');
		expect(await balanceOf('411')).toBe(0);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('settles the invoice at once when the deposit covers it', async () => {
		const id = await quoteOf(10000);
		await sales.payDeposit(id, { ...cheque, amountCents: 10000 });
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		expect((await sales.getSale(invoice.id))?.status).toBe('PAID');
	});
});
