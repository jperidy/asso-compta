import {
	accounts,
	auxiliaryCode,
	transfer,
	treasuryAccount,
	treasuryJournal,
	type Party
} from '#lib/domain/accounting';
import { addDays } from '#lib/domain/dates';
import { isSettled, lastPayment, remainingOf } from '#lib/domain/payments';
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
	/** Part of the document paid; the whole of what is left when absent */
	amountCents?: number;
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

/** Records a payment of an expense and posts it; the document is settled once the payments cover it */
async function addPayment(tx: Tx, id: number, payment: Payment, matchId: number | null = null) {
	const { purchase, party, label } = await context(tx, id);
	const before = await tx.invoicePayment.findMany({ where: { purchaseId: id } });
	const left = remainingOf(purchase.amountCents, before);
	const amountCents = payment.amountCents ?? left;
	if (
		amountCents === 0 ||
		Math.sign(amountCents) !== Math.sign(purchase.amountCents) ||
		Math.abs(amountCents) > Math.abs(left)
	) {
		throw new BusinessError(
			'Le montant payé doit être positif et ne pas dépasser le reste à payer.'
		);
	}
	const entry = await post(
		tx,
		{
			journal: treasuryJournal(payment.paymentMethod),
			date: payment.paymentDate,
			label: `Règlement ${label}`,
			pieceRef: purchase.number,
			pieceDate: purchase.invoiceDate,
			lines: transfer(party, { accountCode: treasuryAccount(payment.paymentMethod) }, amountCents)
		},
		source(id)
	);
	const row = await tx.invoicePayment.create({
		data: {
			purchaseId: id,
			date: payment.paymentDate,
			method: payment.paymentMethod,
			amountCents,
			reference: payment.paymentReference ?? '',
			entryId: entry.id,
			matchId
		}
	});
	await settle(tx, id);
	return row;
}

/** The date and method kept on the expense tell it is paid in full: they follow its payments */
async function settle(tx: Tx, id: number) {
	const purchase = await tx.purchase.findUniqueOrThrow({ where: { id } });
	const payments = await tx.invoicePayment.findMany({ where: { purchaseId: id } });
	const last = isSettled(purchase.amountCents, payments) ? lastPayment(payments) : undefined;
	await tx.purchase.update({
		where: { id },
		data: {
			paymentDate: last?.date ?? null,
			paymentMethod: last?.method ?? null,
			paymentReference: last?.reference ?? ''
		}
	});
}

/** The invoice entries were reversed and posted again: each payment gets its entry back */
async function repost(
	tx: Tx,
	id: number,
	payment: { id: number; date: string; method: PaymentMethod; amountCents: number }
) {
	const { purchase, party, label } = await context(tx, id);
	const entry = await post(
		tx,
		{
			journal: treasuryJournal(payment.method),
			date: payment.date,
			label: `Règlement ${label}`,
			pieceRef: purchase.number,
			pieceDate: purchase.invoiceDate,
			lines: transfer(party, { accountCode: treasuryAccount(payment.method) }, payment.amountCents)
		},
		source(id)
	);
	await tx.invoicePayment.update({ where: { id: payment.id }, data: { entryId: entry.id } });
}

function validate(input: PurchaseInput) {
	if (input.amountCents === 0) throw new BusinessError('Le montant ne peut pas être nul.');
	if (input.dueDate && input.dueDate < input.invoiceDate) {
		throw new BusinessError('L’échéance ne peut pas précéder la date de la facture.');
	}
}

/** An earlier expense of the same supplier, amount and invoice number (or date) */
export async function findDuplicate(
	input: Pick<PurchaseInput, 'contactId' | 'amountCents' | 'invoiceDate' | 'supplierRef'>
) {
	if (!input.contactId) return null;
	return db().purchase.findFirst({
		where: {
			cancelledAt: null,
			contactId: input.contactId,
			amountCents: input.amountCents,
			...(input.supplierRef
				? { supplierRef: input.supplierRef }
				: { invoiceDate: input.invoiceDate })
		},
		select: { id: true, number: true }
	});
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
			number
		}
	});
	await postInvoice(tx, purchase.id);
	if (payment) {
		await addPayment(tx, purchase.id, {
			paymentDate: payment.paymentDate,
			paymentMethod: payment.paymentMethod,
			paymentReference: payment.paymentReference
		});
	}
	return tx.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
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
		const payments = await tx.invoicePayment.findMany({
			where: { purchaseId: id },
			orderBy: { id: 'asc' }
		});
		if (before.amountCents !== input.amountCents) {
			await assertNotReconciled(tx, id);
			const whole = payments.length === 1 && isSettled(before.amountCents, payments);
			if (payments.length && !whole) {
				throw new BusinessError(
					'Cette facture a déjà des paiements partiels : annulez-les avant de changer le montant.'
				);
			}
		}
		if (changed) await reverseSource(tx, source(id));
		await tx.purchase.update({
			where: { id },
			data: { ...input, dueDate: input.dueDate ?? before.dueDate }
		});
		if (changed) {
			await postInvoice(tx, id);
			for (const payment of payments) {
				const amountCents = payments.length === 1 ? input.amountCents : payment.amountCents;
				await tx.invoicePayment.update({ where: { id: payment.id }, data: { amountCents } });
				await repost(tx, id, { ...payment, amountCents });
			}
			await settle(tx, id);
		}
	});
}

export const payPurchase = (id: number, payment: Payment) =>
	db().$transaction((tx) => payPurchaseIn(tx, id, payment));

export async function payPurchaseIn(tx: Tx, id: number, payment: Payment, matchId?: number) {
	const purchase = await editable(tx, id);
	if (purchase.paymentDate) throw new BusinessError('Cette facture est déjà payée.');
	return addPayment(tx, id, payment, matchId ?? null);
}

/** Cancels one payment, or all of them; a payment made by a bank link goes with the link */
export const unpayPurchase = (id: number, paymentId?: number) =>
	db().$transaction(async (tx) => {
		await assertNotReconciled(tx, id);
		await unpayPurchaseIn(tx, id, paymentId);
	});

export async function unpayPurchaseIn(tx: Tx, id: number, paymentId?: number) {
	await editable(tx, id);
	const payments = await tx.invoicePayment.findMany({
		where: { purchaseId: id, ...(paymentId && { id: paymentId }) }
	});
	if (paymentId && !payments.length) throw new BusinessError('Ce paiement n’existe plus.');
	const entryIds = payments.flatMap((p) => (p.entryId ? [p.entryId] : []));
	if (entryIds.length) await reverseSource(tx, source(id), ['BQ', 'CA'], entryIds);
	await tx.invoicePayment.deleteMany({ where: { id: { in: payments.map((p) => p.id) } } });
	await settle(tx, id);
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
		include: {
			contact: true,
			category: true,
			attachments: true,
			invoicePayments: { orderBy: [{ date: 'asc' }, { id: 'asc' }] }
		}
	});
