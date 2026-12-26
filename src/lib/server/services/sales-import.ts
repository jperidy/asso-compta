import {
	accounts,
	auxiliaryCode,
	transfer,
	receiptAccount,
	treasuryAccount,
	treasuryJournal,
	type Line
} from '#lib/domain/accounting';
import {
	allocate,
	expectedCents,
	invoicesOf,
	invoiceTotal,
	isAdvance,
	lineTotal,
	type ImportedInvoice,
	type ImportedPayment,
	type ImportedSale,
	type ReceiptMethodCode
} from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { assertOpen, post, reverseSource } from './ledger';

export interface SalesImportChoices {
	system: string;
	fileNames: string;
	accounts: Record<string, string>;
}

export interface SalesImportResult {
	created: number;
	skipped: number;
	invoicesAdded: number;
	paymentsAdded: number;
	paymentsSkipped: number;
	totalCents: number;
}

const cashMethods = new Set<ReceiptMethodCode>([
	'TRANSFER',
	'CARD',
	'DIRECT_DEBIT',
	'CHEQUE',
	'CASH'
]);

function merge(lines: Line[]) {
	const sums = new Map<string, Line>();
	for (const line of lines) {
		const key = `${line.accountCode}|${line.auxCode ?? ''}`;
		const sum = sums.get(key) ?? { ...line, debitCents: 0, creditCents: 0 };
		sum.debitCents += line.debitCents;
		sum.creditCents += line.creditCents;
		sums.set(key, sum);
	}
	return [...sums.values()]
		.map((line) => {
			const net = line.debitCents - line.creditCents;
			return { ...line, debitCents: Math.max(net, 0), creditCents: Math.max(-net, 0) };
		})
		.filter((line) => line.debitCents || line.creditCents);
}

function mainAccount(sale: ImportedSale, mapped: (code: string) => string) {
	const byAccount = new Map<string, number>();
	for (const line of sale.lines) {
		const code = mapped(line.accountCode);
		byAccount.set(code, (byAccount.get(code) ?? 0) + lineTotal(line));
	}
	return [...byAccount.entries()].sort((a, b) => b[1] - a[1])[0]![0];
}

async function clientId(tx: Tx, sale: ImportedSale, known: Map<string, number>) {
	const key = sale.customer.toLocaleLowerCase('fr');
	const existing = known.get(key);
	if (existing) return existing;
	const { id } = await tx.contact.create({
		data: { name: sale.customer, kind: 'CLIENT', email: sale.email }
	});
	known.set(key, id);
	return id;
}

const partyOf = (document: { contactId: number; contact: { name: string } }) => ({
	accountCode: accounts.client,
	auxCode: auxiliaryCode('C', document.contactId),
	auxLabel: document.contact.name
});

async function receive(
	tx: Tx,
	documentId: number,
	paymentId: number,
	payment: Pick<ImportedPayment, 'date' | 'method' | 'amountCents' | 'invoiceRef'>
) {
	// A customer's credit is no money: it only stays on their own account, where it already is
	if (payment.method === 'CUSTOMER_CREDIT') return;
	const document = await tx.salesDocument.findUniqueOrThrow({
		where: { id: documentId },
		include: { contact: true }
	});
	// Already matched with its bank line before its sale arrived: nothing is left to wait for
	const { transactionId } = await tx.salesPayment.findUniqueOrThrow({
		where: { id: paymentId },
		select: { transactionId: true }
	});
	const held = transactionId === null && ['CHEQUE', 'HOLIDAY_VOUCHER'].includes(payment.method);
	await post(
		tx,
		{
			journal: treasuryJournal(payment.method),
			date: payment.date,
			label: `Encaissement ${document.contact.name} - ${document.externalRef}`,
			pieceRef: payment.invoiceRef || document.externalRef!,
			pieceDate: document.issueDate,
			lines: transfer(
				{ accountCode: held ? receiptAccount(payment.method) : treasuryAccount(payment.method) },
				partyOf(document),
				payment.amountCents
			)
		},
		{ type: 'SALE', id: documentId }
	);
	if (held) {
		await tx.salesPayment.update({ where: { id: paymentId }, data: { inHand: true } });
	}
}

async function bill(
	tx: Tx,
	orderId: number,
	invoice: ImportedInvoice,
	mapped: (code: string) => string,
	batchId: number
) {
	const order = await tx.salesDocument.findUniqueOrThrow({
		where: { id: orderId },
		include: { contact: true, lines: { orderBy: { position: 'asc' } } }
	});
	const net = invoiceTotal(invoice);
	const sign = net < 0 ? -1 : 1;
	const ordered = order.lines.map((line) => ({ ...line, cents: lineTotal(line) }));
	const parts = invoice.lines.flatMap(({ accountCode, amountCents }) => {
		const code = mapped(accountCode);
		return allocate(amountCents, code, ordered).map((part) => ({ ...part, accountCode: code }));
	});
	const { id } = await tx.salesDocument.create({
		data: {
			kind: net < 0 ? 'CREDIT_NOTE' : 'INVOICE',
			status: 'ISSUED',
			contactId: order.contactId,
			categoryId: order.categoryId,
			subject: `Commande ${order.externalRef}`,
			issueDate: invoice.date,
			dueDate: invoice.date,
			totalCents: net * sign,
			externalSystem: order.externalSystem,
			externalRef: invoice.reference,
			externalInvoiceRefs: invoice.reference,
			sourceId: orderId,
			batchId,
			lines: {
				create: parts.map((part, index) => ({
					position: index + 1,
					designation:
						part.line?.designation ?? (isAdvance(part.accountCode) ? 'Acompte' : 'Montant facturé'),
					quantityHundredths: 100,
					unit: 'unité',
					unitPriceCents: part.amountCents * sign,
					serviceStart: part.line?.serviceStart ?? '',
					serviceEnd: part.line?.serviceEnd ?? '',
					accountCode: part.accountCode,
					productType: part.line?.productType ?? ''
				}))
			}
		}
	});
	const party = partyOf(order);
	const lines: Line[] = merge(
		invoice.lines.flatMap(({ accountCode, amountCents }) =>
			transfer(party, { accountCode: mapped(accountCode) }, amountCents)
		)
	);
	if (!lines.length) return;
	await post(
		tx,
		{
			journal: 'VE',
			date: invoice.date,
			label: `${order.contact.name} - ${order.externalRef}`,
			pieceRef: invoice.reference,
			pieceDate: invoice.date,
			lines
		},
		{ type: 'SALE', id }
	);
}

async function settle(tx: Tx, orderId: number) {
	const order = await tx.salesDocument.findUniqueOrThrow({
		where: { id: orderId },
		include: { derived: true, payments: true }
	});
	const { derived, payments } = order;
	if (!derived.length && !payments.length) return;
	const expected = expectedCents(
		order.totalCents,
		derived.map((d) => (d.kind === 'CREDIT_NOTE' ? -d.totalCents : d.totalCents))
	);
	const received = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
	const settled = received >= expected;
	const largest = [...payments].sort((a, b) => b.amountCents - a.amountCents)[0];
	const data = {
		status: settled ? ('PAID' as const) : ('ISSUED' as const),
		paymentDate: settled
			? (payments
					.map((payment) => payment.date)
					.sort()
					.at(-1) ?? null)
			: null,
		paymentMethod:
			settled && largest && cashMethods.has(largest.method) ? (largest.method as never) : null
	};
	await tx.salesDocument.update({ where: { id: orderId }, data });
	await tx.salesDocument.updateMany({
		where: { sourceId: orderId, kind: 'INVOICE' },
		data: { status: data.status }
	});
}

export function importSales(
	sales: ImportedSale[],
	payments: ImportedPayment[],
	choices: SalesImportChoices,
	toolInvoices?: ImportedInvoice[]
) {
	const system = choices.system.trim();
	if (!system) throw new BusinessError('Indiquez le nom de l’outil de vente.');
	const mapped = (code: string) =>
		isAdvance(code) ? accounts.customerAdvance : (choices.accounts[code] ?? '');
	const invoices = invoicesOf({ sales, payments, invoices: toolInvoices, rejected: [] });
	return db().$transaction(
		async (tx): Promise<SalesImportResult> => {
			const used = new Set(
				[
					...sales.flatMap((sale) => sale.lines),
					...invoices.flatMap((invoice) => invoice.lines)
				].map((line) => mapped(line.accountCode))
			);
			if (used.has('')) throw new BusinessError('Choisissez un compte pour chaque code comptable.');
			for (const [sourceCode, accountCode] of Object.entries(choices.accounts)) {
				await tx.externalAccountMap.upsert({
					where: { system_sourceCode: { system, sourceCode } },
					create: { system, sourceCode, accountCode },
					update: { accountCode }
				});
			}
			const found = await tx.account.findMany({ where: { code: { in: [...used] } } });
			const missing = [...used].filter((code) => !found.some((account) => account.code === code));
			if (missing.length) throw new BusinessError(`Comptes inconnus : ${missing.join(', ')}.`);

			const existingSales = await tx.salesDocument.findMany({
				where: { externalSystem: system, externalRef: { in: sales.map((sale) => sale.reference) } },
				select: { id: true, externalRef: true }
			});
			const documents = new Map(existingSales.map((row) => [row.externalRef!, row.id]));
			const fresh = sales.filter((sale) => !documents.has(sale.reference));
			const existingPayments = await tx.salesPayment.findMany({
				where: {
					externalSystem: system,
					externalKey: { in: payments.map((payment) => payment.key) }
				},
				select: { id: true, externalKey: true, documentId: true }
			});
			const knownPayments = new Map(existingPayments.map((row) => [row.externalKey!, row]));
			const newPayments = payments.filter((payment) => !knownPayments.has(payment.key));
			const totalCents = fresh.reduce((sum, sale) => sum + sale.totalCents, 0);

			const batch = await tx.importBatch.create({
				data: {
					system,
					fileNames: choices.fileNames,
					documentCount: fresh.length,
					paymentCount: newPayments.length,
					totalCents
				}
			});

			const incomeCategories = await tx.category.findMany({
				where: { kind: 'INCOME', active: true }
			});
			const fallback =
				incomeCategories.find((category) => category.accountCode === '706') ?? incomeCategories[0];
			if (!fallback) throw new BusinessError('Aucune catégorie de recettes n’est disponible.');
			const contacts = await tx.contact.findMany();
			const clients = new Map(
				contacts.map((contact) => [contact.name.toLocaleLowerCase('fr'), contact.id])
			);

			for (const sale of [...fresh].sort((a, b) => a.date.localeCompare(b.date))) {
				const contactId = await clientId(tx, sale, clients);
				const category =
					incomeCategories.find((item) => item.accountCode === mainAccount(sale, mapped)) ??
					fallback;
				const document = await tx.salesDocument.create({
					data: {
						kind: 'ORDER',
						status: sale.totalCents === 0 ? 'PAID' : 'ISSUED',
						contactId,
						categoryId: category.id,
						subject: sale.lines[0]!.designation,
						issueDate: sale.date,
						dueDate: sale.date,
						totalCents: sale.totalCents,
						externalSystem: system,
						externalRef: sale.reference,
						externalInvoiceRefs: sale.invoices.join(', '),
						batchId: batch.id,
						lines: {
							create: sale.lines.map((line, index) => ({
								position: index + 1,
								designation: line.designation,
								quantityHundredths: line.quantityHundredths,
								unit: 'unité',
								unitPriceCents: line.unitPriceCents,
								serviceStart: line.serviceStart,
								serviceEnd: line.serviceEnd,
								accountCode: mapped(line.accountCode),
								productType: line.productType
							}))
						}
					}
				});
				documents.set(sale.reference, document.id);
			}

			const orders = await tx.salesDocument.findMany({
				where: {
					externalSystem: system,
					kind: 'ORDER',
					externalRef: { in: invoices.map((invoice) => invoice.saleReference) }
				},
				select: { id: true, externalRef: true }
			});
			for (const order of orders) documents.set(order.externalRef!, order.id);
			const billed = new Set(
				(
					await tx.salesDocument.findMany({
						where: {
							externalSystem: system,
							externalRef: { in: invoices.map((invoice) => invoice.reference) }
						},
						select: { externalRef: true }
					})
				).map((row) => row.externalRef!)
			);
			const newInvoices = invoices
				.filter((invoice) => documents.has(invoice.saleReference) && !billed.has(invoice.reference))
				.sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference));
			for (const invoice of newInvoices) {
				await bill(tx, documents.get(invoice.saleReference)!, invoice, mapped, batch.id);
			}

			for (const payment of newPayments) {
				const documentId = documents.get(payment.saleReference) ?? null;
				const row = await tx.salesPayment.create({
					data: {
						documentId,
						date: payment.date,
						method: payment.method,
						methodDetail: payment.methodDetail,
						amountCents: payment.amountCents,
						invoiceRef: payment.invoiceRef,
						externalSystem: system,
						externalKey: payment.key,
						batchId: batch.id
					}
				});
				if (documentId) await receive(tx, documentId, row.id, payment);
			}
			for (const payment of payments) {
				const known = knownPayments.get(payment.key);
				const documentId = documents.get(payment.saleReference);
				if (known && !known.documentId && documentId) {
					await tx.salesPayment.update({ where: { id: known.id }, data: { documentId } });
					await receive(tx, documentId, known.id, payment);
				}
			}
			const touched = new Set(
				[...payments, ...newInvoices]
					.map((item) => documents.get(item.saleReference))
					.filter((id) => id !== undefined)
			);
			for (const documentId of touched) await settle(tx, documentId);

			return {
				created: fresh.length,
				skipped: sales.length - fresh.length,
				invoicesAdded: newInvoices.length,
				paymentsAdded: newPayments.length,
				paymentsSkipped: payments.length - newPayments.length,
				totalCents
			};
		},
		{ timeout: 120000 }
	);
}

export async function alreadyImported(system: string, references: string[]) {
	const rows = await db().salesDocument.findMany({
		where: { externalSystem: system.trim(), externalRef: { in: references } },
		select: { externalRef: true }
	});
	return rows.length;
}

export const lastImports = () => db().importBatch.findMany({ orderBy: { id: 'desc' }, take: 5 });

export const revenueAccounts = () =>
	db().account.findMany({
		where: { code: { startsWith: '7' }, active: true },
		orderBy: { code: 'asc' },
		select: { code: true, label: true }
	});

export async function savedAccounts(system: string) {
	const rows = await db().externalAccountMap.findMany({ where: { system: system.trim() } });
	return new Map(rows.map((row) => [row.sourceCode, row.accountCode]));
}

export interface LineClassification {
	lineId: number;
	accountCode: string;
	axisValueId: number | null;
}

export function reclassifyInvoice(invoiceId: number, changes: LineClassification[]) {
	return db().$transaction(async (tx) => {
		const invoice = await tx.salesDocument.findUniqueOrThrow({
			where: { id: invoiceId },
			include: { contact: true, lines: { orderBy: { position: 'asc' } } }
		});
		if (!invoice.externalSystem || !['INVOICE', 'CREDIT_NOTE'].includes(invoice.kind)) {
			throw new BusinessError('Seules les factures reprises d’un outil se reclassent ici.');
		}
		const revenue = new Set((await revenueAccounts()).map((account) => account.code));
		let accountChanged = false;
		for (const change of changes) {
			const line = invoice.lines.find((item) => item.id === change.lineId);
			if (!line) throw new BusinessError('Ligne inconnue.');
			if (isAdvance(line.accountCode)) continue;
			if (!revenue.has(change.accountCode)) {
				throw new BusinessError('Choisissez un compte de produits (classe 7).');
			}
			if (line.accountCode === change.accountCode && line.axisValueId === change.axisValueId) {
				continue;
			}
			accountChanged ||= line.accountCode !== change.accountCode;
			Object.assign(line, change, { modified: true });
			await tx.salesLine.update({
				where: { id: line.id },
				data: {
					accountCode: change.accountCode,
					axisValueId: change.axisValueId,
					modified: true
				}
			});
		}
		if (!accountChanged) return;
		await assertOpen(tx, invoice.issueDate);
		await reverseSource(tx, { type: 'SALE', id: invoiceId }, ['VE']);
		const sign = invoice.kind === 'CREDIT_NOTE' ? -1 : 1;
		const party = partyOf(invoice);
		await post(
			tx,
			{
				journal: 'VE',
				date: invoice.issueDate,
				label: `${invoice.contact.name} - ${invoice.subject}`,
				pieceRef: invoice.externalRef ?? '',
				pieceDate: invoice.issueDate,
				lines: merge(
					invoice.lines.flatMap((line) =>
						transfer(party, { accountCode: line.accountCode }, lineTotal(line) * sign)
					)
				)
			},
			{ type: 'SALE', id: invoiceId }
		);
	});
}
