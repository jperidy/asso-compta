import {
	accounts,
	auxiliaryCode,
	transfer,
	treasuryAccount,
	treasuryJournal,
	type Line,
	type Party
} from '#lib/domain/accounting';
import {
	creditNotes,
	lineTotal,
	type ImportedPayment,
	type ImportedSale,
	type ReceiptMethodCode
} from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { post } from './ledger';

export interface SalesImportChoices {
	system: string;
	fileNames: string;
	accounts: Record<string, string>;
}

export interface SalesImportResult {
	created: number;
	skipped: number;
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

async function receive(
	tx: Tx,
	documentId: number,
	payment: Pick<ImportedPayment, 'date' | 'method' | 'amountCents' | 'invoiceRef'>
) {
	const document = await tx.salesDocument.findUniqueOrThrow({
		where: { id: documentId },
		include: { contact: true }
	});
	// A customer's credit is no money: it only moves between what they owe and what is owed to them
	const credit = payment.method === 'CUSTOMER_CREDIT';
	const party = {
		accountCode: accounts.client,
		auxCode: auxiliaryCode('C', document.contactId),
		auxLabel: document.contact.name
	};
	await post(
		tx,
		{
			journal: credit ? 'OD' : treasuryJournal(payment.method),
			date: payment.date,
			label: `Encaissement ${document.contact.name} - ${document.externalRef}`,
			pieceRef: payment.invoiceRef || document.externalRef!,
			pieceDate: document.issueDate,
			lines: transfer(
				credit
					? { ...party, accountCode: accounts.customerCredit }
					: { accountCode: treasuryAccount(payment.method) },
				party,
				payment.amountCents
			)
		},
		{ type: 'SALE', id: documentId }
	);
}

async function creditBack(tx: Tx, documentId: number, batchId: number) {
	const document = await tx.salesDocument.findUniqueOrThrow({
		where: { id: documentId },
		include: { contact: true, lines: true, payments: true }
	});
	const { externalSystem } = document;
	for (const credit of creditNotes(document.totalCents, document.payments)) {
		const externalRef = credit.invoiceRef || `${document.externalRef}-AV`;
		const known = await tx.salesDocument.findUnique({
			where: { externalSystem_externalRef: { externalSystem, externalRef } }
		});
		if (known) continue;
		// The export does not say which line is given back: the one of that amount, else the largest
		const line =
			document.lines.find((item) => lineTotal(item) === credit.amountCents) ??
			[...document.lines].sort((a, b) => lineTotal(b) - lineTotal(a))[0]!;
		const { id } = await tx.salesDocument.create({
			data: {
				kind: 'CREDIT_NOTE',
				status: 'ISSUED',
				contactId: document.contactId,
				categoryId: document.categoryId,
				subject: `Avoir sur ${document.externalRef}`,
				issueDate: credit.date,
				dueDate: credit.date,
				totalCents: credit.amountCents,
				externalSystem,
				externalRef,
				externalInvoiceRefs: credit.invoiceRef,
				sourceId: documentId,
				batchId,
				lines: {
					create: {
						position: 1,
						designation: line.designation,
						quantityHundredths: 100,
						unit: 'unité',
						unitPriceCents: credit.amountCents,
						serviceStart: line.serviceStart,
						serviceEnd: line.serviceEnd,
						accountCode: line.accountCode,
						productType: line.productType
					}
				}
			}
		});
		await post(
			tx,
			{
				journal: 'VE',
				date: credit.date,
				label: `Avoir ${document.contact.name} - ${document.externalRef}`,
				pieceRef: externalRef,
				pieceDate: credit.date,
				lines: transfer(
					{ accountCode: line.accountCode },
					{
						accountCode: accounts.client,
						auxCode: auxiliaryCode('C', document.contactId),
						auxLabel: document.contact.name
					},
					credit.amountCents
				)
			},
			{ type: 'SALE', id }
		);
	}
}

async function settle(tx: Tx, documentId: number) {
	const document = await tx.salesDocument.findUniqueOrThrow({
		where: { id: documentId },
		include: { derived: { where: { kind: 'CREDIT_NOTE' } } }
	});
	const due = document.totalCents - document.derived.reduce((sum, c) => sum + c.totalCents, 0);
	const payments = await tx.salesPayment.findMany({ where: { documentId } });
	const received = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
	if (document.totalCents <= 0 || received < due || !payments.length) return;
	const largest = [...payments].sort((a, b) => b.amountCents - a.amountCents)[0]!;
	await tx.salesDocument.update({
		where: { id: documentId },
		data: {
			status: 'PAID',
			paymentDate: payments
				.map((payment) => payment.date)
				.sort()
				.at(-1),
			paymentMethod: cashMethods.has(largest.method) ? (largest.method as never) : null
		}
	});
}

export function importSales(
	sales: ImportedSale[],
	payments: ImportedPayment[],
	choices: SalesImportChoices
) {
	const system = choices.system.trim();
	if (!system) throw new BusinessError('Indiquez le nom de l’outil de vente.');
	const mapped = (code: string) => choices.accounts[code] ?? '';
	return db().$transaction(
		async (tx): Promise<SalesImportResult> => {
			const used = new Set(
				sales.flatMap((sale) => sale.lines.map((line) => mapped(line.accountCode)))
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
						kind: 'INVOICE',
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
				if (sale.totalCents === 0) continue;
				const party: Party = {
					accountCode: accounts.client,
					auxCode: auxiliaryCode('C', contactId),
					auxLabel: sale.customer
				};
				const perAccount = new Map<string, number>();
				for (const line of sale.lines) {
					const code = mapped(line.accountCode);
					perAccount.set(code, (perAccount.get(code) ?? 0) + lineTotal(line));
				}
				await post(
					tx,
					{
						journal: 'VE',
						date: sale.date,
						label: `${sale.customer} - ${sale.reference}`,
						pieceRef: sale.invoices[0] ?? sale.reference,
						pieceDate: sale.date,
						lines: merge(
							[...perAccount].flatMap(([accountCode, cents]) =>
								transfer(party, { accountCode }, cents)
							)
						)
					},
					{ type: 'SALE', id: document.id }
				);
			}

			for (const payment of newPayments) {
				const documentId = documents.get(payment.saleReference) ?? null;
				await tx.salesPayment.create({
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
				if (documentId) await receive(tx, documentId, payment);
			}
			for (const payment of payments) {
				const known = knownPayments.get(payment.key);
				const documentId = documents.get(payment.saleReference);
				if (known && !known.documentId && documentId) {
					await tx.salesPayment.update({ where: { id: known.id }, data: { documentId } });
					await receive(tx, documentId, payment);
				}
			}
			const touched = new Set(
				payments
					.map((payment) => documents.get(payment.saleReference))
					.filter((id) => id !== undefined)
			);
			for (const documentId of touched) {
				await creditBack(tx, documentId, batch.id);
				await settle(tx, documentId);
			}

			return {
				created: fresh.length,
				skipped: sales.length - fresh.length,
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
