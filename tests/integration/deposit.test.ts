import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import type { Statement } from '#lib/domain/ofx';
import {
	chequesInHand,
	recordChequeDeposit,
	cancelOperation
} from '#lib/server/services/operations';
import { candidates, importStatements, reconcile } from '#lib/server/services/bank';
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
		expect(await balanceOf('5112')).toBe(5000);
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

	it('hands a cheque still in hand over to the invoice without counting it twice', async () => {
		const id = await quoteOf();
		await sales.payDeposit(id, { ...cheque, amountCents: 5000, paymentMethod: 'CHEQUE' });
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		const held = (await chequesInHand()).filter((p) =>
			[id, invoice.id].includes(p.salesDocumentId ?? 0)
		);
		expect(held.map((p) => [p.salesDocumentId, p.amountCents])).toEqual([[invoice.id, 5000]]);
	});

	it('settles the invoice at once when the deposit covers it', async () => {
		const id = await quoteOf(10000);
		await sales.payDeposit(id, { ...cheque, amountCents: 10000 });
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		expect((await sales.getSale(invoice.id))?.status).toBe('PAID');
	});

	it('matches a bank line to a deposit on the quote and hands the match to the invoice', async () => {
		const id = await quoteOf(30000);
		await sales.payDeposit(id, {
			paymentDate: '2026-03-06',
			paymentMethod: 'TRANSFER',
			amountCents: 7000
		});
		const statement: Statement = {
			bankId: '1',
			branchId: '1',
			number: '9',
			savings: false,
			start: '2026-03-01',
			balanceCents: 7000,
			balanceDate: '2026-03-07',
			lines: [
				{
					fitid: 'D1',
					date: '2026-03-07',
					amountCents: 7000,
					label: 'VIR ECOLE ACOMPTE',
					reference: ''
				}
			]
		};
		await importStatements([statement]);
		const offered = (await candidates()).find((c) => c.key === `sale:${id}`);
		expect(offered?.amountCents).toBe(7000);
		const line = await db().bankTransaction.findFirstOrThrow({ where: { fitid: 'D1' } });
		const before = await balanceOf('512');
		await reconcile(line.id, [`sale:${id}`]);
		expect(await balanceOf('512')).toBe(before);
		expect((await candidates()).some((c) => c.key === `sale:${id}`)).toBe(false);
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		expect(await db().bankMatch.count({ where: { salesDocumentId: invoice.id } })).toBe(1);
		expect((await candidates()).find((c) => c.key === `sale:${invoice.id}`)?.amountCents).toBe(
			23000
		);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('keeps a cheque in hand on 5112 until it is paid in, then matches the bank deposit', async () => {
		const id = await quoteOf(12000);
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		const before = { held: await balanceOf('5112'), bank: await balanceOf('512') };
		await sales.payInvoice(invoice.id, { paymentDate: '2026-04-02', paymentMethod: 'CHEQUE' });
		expect(await balanceOf('5112')).toBe(before.held + 12000);
		expect(await balanceOf('512')).toBe(before.bank);
		const [held] = (await chequesInHand()).filter((p) => p.salesDocumentId === invoice.id);
		expect(held).toBeDefined();
		await expect(recordChequeDeposit({ date: '2026-04-03', paymentIds: [] })).rejects.toThrow(
			'Cochez'
		);
		const deposit = await recordChequeDeposit({ date: '2026-04-03', paymentIds: [held!.id] });
		expect(await balanceOf('5112')).toBe(before.held);
		expect(await balanceOf('512')).toBe(before.bank + 12000);
		await expect(sales.unpayInvoice(invoice.id)).rejects.toThrow('remise');
		await expect(
			recordChequeDeposit({ date: '2026-04-03', paymentIds: [held!.id] })
		).rejects.toThrow('plus en main');
		await cancelOperation(deposit.id);
		expect(await balanceOf('5112')).toBe(before.held + 12000);
		await sales.unpayInvoice(invoice.id);
		expect(await balanceOf('5112')).toBe(before.held);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('keeps a holiday voucher on the bank outside the counter: no ANCV link would take it out of 5118', async () => {
		const voucher = { ...cheque, paymentMethod: 'HOLIDAY_VOUCHER' as const };
		const bank = await balanceOf('512');
		const id = await quoteOf();
		await sales.payDeposit(id, { ...voucher, amountCents: 5000 });
		const invoice = await sales.invoiceFromQuote(id);
		await sales.issue(invoice.id);
		await sales.payInvoice(invoice.id, voucher);
		expect(await balanceOf('5118')).toBe(0);
		expect(await balanceOf('512')).toBe(bank + 20000);
	});
});
