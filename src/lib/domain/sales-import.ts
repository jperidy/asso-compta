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

export interface SalesExchange {
	sales: ImportedSale[];
	payments: ImportedPayment[];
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

export function parseSalesExchange(salesContent: string, paymentsContent: string): SalesExchange {
	const rejected: string[] = [];
	const sales = parseSales(salesContent, rejected);
	const payments = paymentsContent.trim() ? parsePayments(paymentsContent, rejected) : [];
	return { sales, payments, rejected };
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
	const credits = new Map(
		exchange.sales.map((sale) => {
			const own = exchange.payments.filter((payment) => payment.saleReference === sale.reference);
			const total = creditNotes(sale.totalCents, own).reduce((sum, c) => sum + c.amountCents, 0);
			return [sale.reference, total];
		})
	);
	const due = (sale: ImportedSale) => sale.totalCents - credits.get(sale.reference)!;
	const accounts = new Map<string, AccountUse>();
	for (const sale of exchange.sales) {
		for (const line of sale.lines) {
			const use = accounts.get(line.accountCode) ?? {
				code: line.accountCode,
				lines: 0,
				totalCents: 0
			};
			use.lines++;
			use.totalCents += lineTotal(line);
			accounts.set(line.accountCode, use);
		}
	}
	const methods = new Map<ReceiptMethodCode, number>();
	for (const payment of exchange.payments) {
		methods.set(payment.method, (methods.get(payment.method) ?? 0) + payment.amountCents);
	}
	return {
		salesCents: exchange.sales.reduce((sum, sale) => sum + sale.totalCents, 0),
		paymentsCents: exchange.payments.reduce((sum, payment) => sum + payment.amountCents, 0),
		overpaid: exchange.sales.filter((sale) => (paid.get(sale.reference) ?? 0) > due(sale)),
		unpaid: exchange.sales.filter((sale) => (paid.get(sale.reference) ?? 0) < due(sale)),
		creditsCents: [...credits.values()].reduce((sum, cents) => sum + cents, 0),
		orphanPayments: exchange.payments.filter((payment) => !known.has(payment.saleReference)),
		accounts: [...accounts.values()].sort((a, b) => b.totalCents - a.totalCents),
		methods: [...methods.entries()].map(([method, totalCents]) => ({ method, totalCents })),
		paid
	};
}

/** Only the very same code is trusted: a longer code is often a sub-account with another meaning */
export const suggestAccount = (code: string, chart: Set<string>) =>
	chart.has(code.trim()) ? code.trim() : '';
