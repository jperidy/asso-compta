import {
	duplicateInvoices,
	monthlyGaps,
	overduePayments,
	type InvoiceFact,
	type PaymentFact
} from '#lib/domain/collection-checks';
import { classifyCredit } from '#lib/domain/payment-matching';
import { today } from '#lib/domain/dates';
import type { ReceiptMethodCode } from '#lib/domain/sales-import';
import { db } from '../db';

export async function collectionChecks(now = today()) {
	const since = `${Number(now.slice(0, 4)) - 1}-01-01`;
	const [payments, ticketed, lines, invoices] = await Promise.all([
		db().salesPayment.findMany({
			where: { date: { gte: since } },
			include: { document: { include: { contact: true } } }
		}),
		db().invoicePayment.findMany({
			where: {
				date: { gte: since },
				method: { in: ['CARD', 'TRANSFER', 'HOLIDAY_VOUCHER'] },
				salesDocument: { counter: true, status: 'PAID' }
			},
			include: { salesDocument: { include: { contact: true, bankMatches: true } } }
		}),
		db().bankTransaction.findMany({
			where: {
				date: { gte: since },
				amountCents: { gt: 0 },
				account: { accountCode: '512' }
			},
			select: { id: true, date: true, amountCents: true, label: true, ignored: true }
		}),
		db().salesDocument.findMany({
			where: {
				kind: { in: ['INVOICE', 'ORDER'] },
				status: { in: ['ISSUED', 'PAID'] },
				issueDate: { gte: since }
			},
			include: { contact: true }
		})
	]);
	const facts: (PaymentFact & { customer: string })[] = payments.map((payment) => ({
		id: payment.id,
		date: payment.date,
		amountCents: payment.amountCents,
		method: payment.method as ReceiptMethodCode,
		linked: payment.transactionId !== null,
		reference: payment.invoiceRef || payment.document?.externalRef || '',
		customer: payment.document?.contact.name ?? ''
	}));
	// Payments taken at the counter weigh as much as imported ones when the bank is compared
	facts.push(
		...ticketed.map((payment) => ({
			id: -payment.id,
			date: payment.date,
			amountCents: payment.amountCents,
			method: payment.method as ReceiptMethodCode,
			linked: !!payment.salesDocument?.bankMatches.length,
			reference: payment.salesDocument?.number ?? '',
			customer: payment.salesDocument?.contact.name ?? ''
		}))
	);
	const fact = (invoice: (typeof invoices)[number]): InvoiceFact => ({
		id: invoice.id,
		contactId: invoice.contactId,
		contactName: invoice.contact.name,
		date: invoice.issueDate,
		totalCents: invoice.totalCents,
		reference: invoice.externalRef ?? invoice.number ?? String(invoice.id)
	});
	const overdue = overduePayments(facts, now).sort((a, b) => a.date.localeCompare(b.date));
	return {
		gaps: monthlyGaps(facts, lines),
		facts: facts.map(({ date, amountCents, method, linked }) => ({
			date,
			amountCents,
			method,
			linked
		})),
		ignoredRemittances: lines
			.filter((line) => line.ignored && classifyCredit(line.label))
			.map(({ date, amountCents }) => ({ date, amountCents })),
		batchPayments: payments
			.filter((payment) => payment.linkSource === 'BATCH')
			.map(({ date, amountCents }) => ({ date, amountCents })),
		overdue: overdue.slice(0, 50),
		overdueCount: overdue.length,
		overdueCents: overdue.reduce((sum, payment) => sum + payment.amountCents, 0),
		duplicates: duplicateInvoices(
			invoices.filter((invoice) => invoice.kind === 'ORDER').map(fact),
			invoices.filter((invoice) => !invoice.externalSystem).map(fact)
		)
	};
}
