import {
	accounts,
	auxiliaryCode,
	transfer,
	treasuryAccount,
	treasuryJournal,
	type Party
} from '#lib/domain/accounting';
import { addDays } from '#lib/domain/dates';
import { formatNumber } from '#lib/domain/sales';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { PaymentMethod } from '../generated/prisma/client';
import { fiscalYearFor, nextSequence, post, reverseSource } from './ledger';

export interface PurchaseInput {
	contactId: number | null;
	claimantName: string;
	label: string;
	supplierRef: string;
	invoiceDate: string;
	dueDate: string | null;
	amountCents: number;
	categoryId: number;
	needsReview: boolean;
}

export interface Payment {
	paymentDate: string;
	paymentMethod: PaymentMethod;
	paymentReference?: string;
}

const source = (id: number) => ({ type: 'PURCHASE', id });

async function context(tx: Tx, id: number) {
	const purchase = await tx.purchase.findUniqueOrThrow({
		where: { id },
		include: { contact: true, category: true }
	});
	let party: Party;
	if (purchase.claimantName) {
		party = { accountCode: accounts.expenseClaims, auxLabel: purchase.claimantName };
	} else if (purchase.contact) {
		party = {
			accountCode: purchase.category.isAsset ? accounts.assetSupplier : accounts.supplier,
			auxCode: auxiliaryCode('F', purchase.contact.id),
			auxLabel: purchase.contact.name
		};
	} else {
		throw new BusinessError('Indiquez un fournisseur ou la personne à rembourser.');
	}
	const who = purchase.claimantName
		? `NDF ${purchase.claimantName}`
		: (purchase.contact?.name ?? '');
	return { purchase, party, label: `${who} - ${purchase.label}` };
}

async function postInvoice(tx: Tx, id: number) {
	const { purchase, party, label } = await context(tx, id);
	await post(
		tx,
		{
			journal: 'AC',
			date: purchase.invoiceDate,
			label,
			pieceRef: purchase.number,
			pieceDate: purchase.invoiceDate,
			lines: transfer({ accountCode: purchase.category.accountCode }, party, purchase.amountCents)
		},
		source(id)
	);
}

async function postPayment(tx: Tx, id: number) {
	const { purchase, party, label } = await context(tx, id);
	if (!purchase.paymentDate || !purchase.paymentMethod) return;
	await post(
		tx,
		{
			journal: treasuryJournal(purchase.paymentMethod),
			date: purchase.paymentDate,
			label: `Règlement ${label}`,
			pieceRef: purchase.number,
			pieceDate: purchase.invoiceDate,
			lines: transfer(
				party,
				{ accountCode: treasuryAccount(purchase.paymentMethod) },
				purchase.amountCents
			)
		},
		source(id)
	);
}

function validate(input: PurchaseInput) {
	if (input.amountCents === 0) throw new BusinessError('Le montant ne peut pas être nul.');
	if (input.dueDate && input.dueDate < input.invoiceDate) {
		throw new BusinessError('L’échéance ne peut pas précéder la date de la facture.');
	}
}

export const createPurchase = (input: PurchaseInput, payment?: Payment) =>
	db().$transaction((tx) => createPurchaseIn(tx, input, payment));

export async function createPurchaseIn(tx: Tx, input: PurchaseInput, payment?: Payment) {
	validate(input);
	const year = (await fiscalYearFor(tx, input.invoiceDate)).label;
	const number = formatNumber('', year, await nextSequence(tx, `purchase:${year}`));
	const purchase = await tx.purchase.create({
		data: {
			...input,
			dueDate: input.dueDate ?? addDays(input.invoiceDate, 30),
			number,
			...payment
		}
	});
	await postInvoice(tx, purchase.id);
	await postPayment(tx, purchase.id);
	return purchase;
}

async function assertNotReconciled(tx: Tx, purchaseId: number) {
	if (await tx.bankMatch.count({ where: { purchaseId } })) {
		throw new BusinessError(
			'Cette dépense est rapprochée d’une opération bancaire : annulez d’abord le rapprochement.'
		);
	}
}

async function editable(tx: Tx, id: number) {
	const purchase = await tx.purchase.findUniqueOrThrow({ where: { id } });
	if (purchase.cancelledAt) throw new BusinessError('Cette facture est annulée.');
	return purchase;
}

export async function updatePurchase(id: number, input: PurchaseInput) {
	validate(input);
	await db().$transaction(async (tx) => {
		const before = await editable(tx, id);
		const accountingFields = [
			'contactId',
			'claimantName',
			'label',
			'invoiceDate',
			'amountCents',
			'categoryId'
		] as const;
		const changed = accountingFields.some((field) => before[field] !== input[field]);
		if (before.amountCents !== input.amountCents) await assertNotReconciled(tx, id);
		if (changed) await reverseSource(tx, source(id));
		await tx.purchase.update({
			where: { id },
			data: { ...input, dueDate: input.dueDate ?? before.dueDate }
		});
		if (changed) {
			await postInvoice(tx, id);
			await postPayment(tx, id);
		}
	});
}

export const payPurchase = (id: number, payment: Payment) =>
	db().$transaction((tx) => payPurchaseIn(tx, id, payment));

export async function payPurchaseIn(tx: Tx, id: number, payment: Payment) {
	const purchase = await editable(tx, id);
	if (purchase.paymentDate) throw new BusinessError('Cette facture est déjà payée.');
	await tx.purchase.update({ where: { id }, data: payment });
	await postPayment(tx, id);
}

export const unpayPurchase = (id: number) =>
	db().$transaction(async (tx) => {
		await assertNotReconciled(tx, id);
		await unpayPurchaseIn(tx, id);
	});

export async function unpayPurchaseIn(tx: Tx, id: number) {
	await editable(tx, id);
	await reverseSource(tx, source(id), ['BQ', 'CA']);
	await tx.purchase.update({
		where: { id },
		data: { paymentDate: null, paymentMethod: null, paymentReference: '' }
	});
}

export async function cancelPurchase(id: number) {
	await db().$transaction(async (tx) => {
		await editable(tx, id);
		await assertNotReconciled(tx, id);
		await reverseSource(tx, source(id));
		await tx.purchase.update({ where: { id }, data: { cancelledAt: new Date() } });
	});
}

export const listPurchases = (filter: { from?: string; to?: string; unpaid?: boolean } = {}) =>
	db().purchase.findMany({
		where: {
			invoiceDate: { gte: filter.from, lte: filter.to },
			...(filter.unpaid && { paymentDate: null, cancelledAt: null })
		},
		include: { contact: true, category: true, _count: { select: { attachments: true } } },
		orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }]
	});

export const getPurchase = (id: number) =>
	db().purchase.findUnique({
		where: { id },
		include: { contact: true, category: true, attachments: true }
	});
