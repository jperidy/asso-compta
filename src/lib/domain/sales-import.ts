import { parseCsvRecords } from './csv';
import { isIsoDate } from './dates';
import { parseFrenchDate } from './expense-import';
import { receiptMethods } from './labels';
import { parseHundredths } from './money';

export type ReceiptMethodCode = keyof typeof receiptMethods;

export interface ImportedSaleLine {
	designation: string;
	quantityHundredths: number;
	unitPriceCents: number;
	accountCode: string;
	productType: string;
	serviceStart: string;
	serviceEnd: string;
}

export interface ImportedSale {
	reference: string;
	date: string;
	customer: string;
	email: string;
	invoices: string[];
	lines: ImportedSaleLine[];
	totalCents: number;
}

export interface ImportedPayment {
	saleReference: string;
	invoiceRef: string;
	date: string;
	method: ReceiptMethodCode;
	methodDetail: string;
	amountCents: number;
	key: string;
}

export interface ImportedInvoice {
	reference: string;
	saleReference: string;
	date: string;
	/** Positive for what is billed, negative for what is given back */
	lines: { accountCode: string; amountCents: number }[];
}

export interface SalesExchange {
	sales: ImportedSale[];
	payments: ImportedPayment[];
	/** Absent when the tool gives no invoice file: one invoice per order is then made up */
	invoices?: ImportedInvoice[];
	rejected: string[];
}

export const salesColumns = [
	'Commande',
	'Date',
	'Client',
	'Email',
	'Libellé',
	'Quantité',
	'Prix unitaire',
	'Compte',
	'Type',
	'Début',
	'Fin',
	'Factures'
] as const;

export const paymentColumns = [
	'Commande',
	'Facture',
	'Date',
	'Mode',
	'Détail',
	'Montant',
	'Référence'
] as const;

export const invoiceColumns = ['Facture', 'Commande', 'Date', 'Compte', 'Montant'] as const;

/** Advances received are billed but are no revenue */
export const isAdvance = (accountCode: string) => accountCode.startsWith('419');

export const lineTotal = (line: Pick<ImportedSaleLine, 'quantityHundredths' | 'unitPriceCents'>) =>
	Math.round((line.quantityHundredths * line.unitPriceCents) / 100);

export function parseDate(value: string) {
	const text = value.trim().slice(0, 10);
	return isIsoDate(text) ? text : parseFrenchDate(text);
}

const methodByLabel = new Map<string, ReceiptMethodCode>(
	(Object.entries(receiptMethods) as [ReceiptMethodCode, string][]).flatMap(([code, label]) => [
		[label.toLocaleLowerCase('fr'), code],
		[code.toLocaleLowerCase('fr'), code]
	])
);

export const parseMethod = (value: string) =>
	methodByLabel.get(value.trim().toLocaleLowerCase('fr'));

function parseSales(content: string, rejected: string[]) {
	const rows = parseCsvRecords(content, [...salesColumns]);
	const grouped = new Map<string, ImportedSale>();
	const refused = new Set<string>();
	for (const [index, row] of rows.entries()) {
		const where = `Commandes, ligne ${index + 2}`;
		const date = parseDate(row.Date);
		const quantity = parseHundredths(row.Quantité || '1');
		const price = parseHundredths(row['Prix unitaire']);
		const serviceStart = row.Début ? parseDate(row.Début) : '';
		const serviceEnd = row.Fin ? parseDate(row.Fin) : '';
		if (!row.Commande || !row.Client || !row.Libellé) {
			rejected.push(`${where} : référence de commande, client ou libellé manquant.`);
			continue;
		}
		if (
			!date ||
			quantity === null ||
			price === null ||
			serviceStart === null ||
			serviceEnd === null
		) {
			rejected.push(`${where} : date, quantité ou prix illisible (commande ${row.Commande}).`);
			refused.add(row.Commande);
			continue;
		}
		const line: ImportedSaleLine = {
			designation: row.Libellé,
			quantityHundredths: quantity,
			unitPriceCents: price,
			accountCode: row.Compte.trim(),
			productType: row.Type,
			serviceStart,
			serviceEnd
		};
		const invoices = row.Factures.split(/[\s,]+/).filter(Boolean);
		const existing = grouped.get(row.Commande);
		if (!existing) {
			grouped.set(row.Commande, {
				reference: row.Commande,
				date,
				customer: row.Client,
				email: row.Email,
				invoices,
				lines: [line],
				totalCents: lineTotal(line)
			});
			continue;
		}
		if (existing.date !== date || existing.customer !== row.Client) {
			rejected.push(`${where} : la commande ${row.Commande} change de date ou de client.`);
			refused.add(row.Commande);
			continue;
		}
		existing.lines.push(line);
		existing.totalCents += lineTotal(line);
		for (const invoice of invoices)
			if (!existing.invoices.includes(invoice)) existing.invoices.push(invoice);
	}
	for (const reference of refused) grouped.delete(reference);
	return [...grouped.values()];
}

function parsePayments(content: string, rejected: string[]) {
	const rows = parseCsvRecords(content, [...paymentColumns]);
	const seen = new Map<string, number>();
	const payments: ImportedPayment[] = [];
	for (const [index, row] of rows.entries()) {
		const where = `Paiements, ligne ${index + 2}`;
		const date = parseDate(row.Date);
		const amount = parseHundredths(row.Montant);
		const method = parseMethod(row.Mode);
		if (!date || amount === null || amount === 0) {
			rejected.push(`${where} : date ou montant illisible.`);
			continue;
		}
		if (!method) {
			rejected.push(`${where} : mode de paiement inconnu (« ${row.Mode} »).`);
			continue;
		}
		const base = [row.Commande, row.Facture, date, method, amount].join('|');
		const rank = (seen.get(base) ?? 0) + 1;
		seen.set(base, rank);
		payments.push({
			saleReference: row.Commande,
			invoiceRef: row.Facture,
			date,
			method,
			methodDetail: row.Détail,
			amountCents: amount,
			key: `${base}|${rank}`
		});
	}
	return payments;
}

function parseInvoices(content: string, rejected: string[]) {
	const rows = parseCsvRecords(content, [...invoiceColumns]);
	const grouped = new Map<string, ImportedInvoice>();
	for (const [index, row] of rows.entries()) {
		const date = parseDate(row.Date);
		const amountCents = parseHundredths(row.Montant);
		if (!row.Facture || !row.Commande || !date || amountCents === null) {
			rejected.push(`Factures, ligne ${index + 2} : référence, date ou montant illisible.`);
			continue;
		}
		const invoice = grouped.get(row.Facture) ?? {
			reference: row.Facture,
			saleReference: row.Commande,
			date,
			lines: []
		};
		invoice.lines.push({ accountCode: row.Compte.trim(), amountCents });
		grouped.set(row.Facture, invoice);
	}
	return [...grouped.values()];
}

export function parseSalesExchange(
	salesContent: string,
	paymentsContent: string,
	invoicesContent = ''
): SalesExchange {
	const rejected: string[] = [];
	const sales = parseSales(salesContent, rejected);
	const payments = paymentsContent.trim() ? parsePayments(paymentsContent, rejected) : [];
	const invoices = invoicesContent.trim() ? parseInvoices(invoicesContent, rejected) : undefined;
	return { sales, payments, invoices, rejected };
}

export const invoiceTotal = (invoice: ImportedInvoice) =>
	invoice.lines.reduce((sum, line) => sum + line.amountCents, 0);

/** The tool's invoices, or one per order with the credit notes its payments reveal */
export function invoicesOf(exchange: SalesExchange): ImportedInvoice[] {
	if (exchange.invoices) return exchange.invoices;
	return exchange.sales.flatMap((sale) => {
		if (!sale.totalCents) return [];
		const reference = sale.invoices[0] ?? `${sale.reference}-F`;
		const perAccount = new Map<string, number>();
		for (const line of sale.lines) {
			perAccount.set(line.accountCode, (perAccount.get(line.accountCode) ?? 0) + lineTotal(line));
		}
		const invoice: ImportedInvoice = {
			reference,
			saleReference: sale.reference,
			date: sale.date,
			lines: [...perAccount].map(([accountCode, amountCents]) => ({ accountCode, amountCents }))
		};
		const paid = exchange.payments.filter((payment) => payment.saleReference === sale.reference);
		const credits = creditNotes(sale.totalCents, paid).map((credit) => {
			// The export does not say which line is given back: the one of that amount, else the largest
			const line =
				sale.lines.find((item) => lineTotal(item) === credit.amountCents) ??
				[...sale.lines].sort((a, b) => lineTotal(b) - lineTotal(a))[0]!;
			const own = credit.invoiceRef && credit.invoiceRef !== reference;
			return {
				reference: own ? credit.invoiceRef : `${sale.reference}-AV`,
				saleReference: sale.reference,
				date: credit.date,
				lines: [{ accountCode: line.accountCode, amountCents: -credit.amountCents }]
			};
		});
		return [invoice, ...credits];
	});
}

/**
 * What the customer is expected to pay: the order, part of which may not be billed yet; once
 * something was given back, only what the invoices and credit notes leave
 */
export function expectedCents(orderedCents: number, invoiced: number[]) {
	const billed = invoiced.reduce((sum, cents) => sum + cents, 0);
	return invoiced.some((cents) => cents < 0) ? billed : Math.max(orderedCents, billed);
}

/** Spreads a billed amount over the products of the order that share its account */
export function allocate<Line extends { accountCode: string; cents: number }>(
	amountCents: number,
	accountCode: string,
	lines: Line[]
) {
	const own = lines.filter((line) => line.accountCode === accountCode && line.cents > 0);
	const whole = own.reduce((sum, line) => sum + line.cents, 0);
	let left = amountCents;
	return own.length
		? own.map((line, index) => {
				const share =
					index === own.length - 1 ? left : Math.round((amountCents * line.cents) / whole);
				left -= share;
				return { line: line as Line | undefined, amountCents: share };
			})
		: [{ line: undefined as Line | undefined, amountCents }];
}

export interface AccountUse {
	code: string;
	lines: number;
	totalCents: number;
}

export interface Credit {
	invoiceRef: string;
	date: string;
	amountCents: number;
}

/**
 * Money given back under an invoice of its own is a credit note, as far as the order total still
 * counts it: some tools lower the total themselves, others keep it.
 */
export function creditNotes(
	totalCents: number,
	payments: (Credit & { method: ReceiptMethodCode })[]
): Credit[] {
	// What is entered and then taken back by the same means on the same invoice is only a correction
	const net = new Map<string, Credit>();
	for (const { invoiceRef, method, date, amountCents } of payments) {
		const key = `${invoiceRef}|${method}`;
		const sum = net.get(key) ?? { invoiceRef, date, amountCents: 0 };
		sum.amountCents += amountCents;
		if (date > sum.date) sum.date = date;
		net.set(key, sum);
	}
	const invoices = new Map<string, Credit>();
	for (const { invoiceRef, date, amountCents } of net.values()) {
		if (amountCents >= 0) continue;
		const sum = invoices.get(invoiceRef) ?? { invoiceRef, date, amountCents: 0 };
		sum.amountCents += amountCents;
		if (date > sum.date) sum.date = date;
		invoices.set(invoiceRef, sum);
	}
	let missing = totalCents - payments.reduce((sum, payment) => sum + payment.amountCents, 0);
	const credits: Credit[] = [];
	for (const invoice of [...invoices.values()].sort((a, b) => a.date.localeCompare(b.date))) {
		const amountCents = Math.min(-invoice.amountCents, missing);
		if (amountCents <= 0) continue;
		credits.push({ ...invoice, amountCents });
		missing -= amountCents;
	}
	return credits;
}

export function summarise(exchange: SalesExchange) {
	const known = new Set(exchange.sales.map((sale) => sale.reference));
	const paid = new Map<string, number>();
	for (const payment of exchange.payments) {
		paid.set(payment.saleReference, (paid.get(payment.saleReference) ?? 0) + payment.amountCents);
	}
	const invoices = invoicesOf(exchange).filter((invoice) => known.has(invoice.saleReference));
	const billed = new Map<string, number[]>();
	for (const invoice of invoices) {
		const list = billed.get(invoice.saleReference) ?? [];
		billed.set(invoice.saleReference, [...list, invoiceTotal(invoice)]);
	}
	const due = (sale: ImportedSale) =>
		expectedCents(sale.totalCents, billed.get(sale.reference) ?? []);
	const accounts = new Map<string, AccountUse>();
	const use = (code: string, cents: number) => {
		const found = accounts.get(code) ?? { code, lines: 0, totalCents: 0 };
		found.lines++;
		found.totalCents += cents;
		accounts.set(code, found);
	};
	for (const sale of exchange.sales) {
		for (const line of sale.lines) use(line.accountCode, lineTotal(line));
	}
	// Codes that only the invoices carry need a choice too
	const ordered = new Set(accounts.keys());
	for (const invoice of exchange.invoices ?? []) {
		for (const line of invoice.lines) {
			if (!ordered.has(line.accountCode) && !isAdvance(line.accountCode)) {
				use(line.accountCode, line.amountCents);
			}
		}
	}
	const methods = new Map<ReceiptMethodCode, number>();
	for (const payment of exchange.payments) {
		methods.set(payment.method, (methods.get(payment.method) ?? 0) + payment.amountCents);
	}
	const totals = invoices.map(invoiceTotal);
	return {
		invoiceCount: invoices.length,
		invoicedCents: totals.reduce((sum, cents) => sum + cents, 0),
		salesCents: exchange.sales.reduce((sum, sale) => sum + sale.totalCents, 0),
		paymentsCents: exchange.payments.reduce((sum, payment) => sum + payment.amountCents, 0),
		overpaid: exchange.sales.filter((sale) => (paid.get(sale.reference) ?? 0) > due(sale)),
		unpaid: exchange.sales.filter((sale) => (paid.get(sale.reference) ?? 0) < due(sale)),
		creditsCents: -totals.filter((cents) => cents < 0).reduce((sum, cents) => sum + cents, 0),
		orphanPayments: exchange.payments.filter((payment) => !known.has(payment.saleReference)),
		accounts: [...accounts.values()].sort((a, b) => b.totalCents - a.totalCents),
		methods: [...methods.entries()].map(([method, totalCents]) => ({ method, totalCents })),
		paid
	};
}

/** Only the very same code is trusted: a longer code is often a sub-account with another meaning */
export const suggestAccount = (code: string, chart: Set<string>) =>
	chart.has(code.trim()) ? code.trim() : '';
