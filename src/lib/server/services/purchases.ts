import { assertSplitKeepsAllocations } from './allocations';
import {
	accounts,
	auxiliaryCode,
	splitInvoice,
	transfer,
	treasuryAccount,
	treasuryJournal,
	type Party
} from '#lib/domain/accounting';
import { addDays } from '#lib/domain/dates';
import { isSettled, lastPayment, remainingOf } from '#lib/domain/payments';
import { formatNumber } from '#lib/domain/sales';
import { mainCategoryId, splitProblem, type SplitLine } from '#lib/domain/ventilation';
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
	/** Where the amount is shared over several categories; the single category otherwise */
	lines?: SplitLine[];
	axisValueId?: number | null;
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
		include: {
			contact: true,
			category: true,
			lines: { include: { category: true }, orderBy: { position: 'asc' } }
		}
	});
	const assetOnly = purchase.lines.length
		? purchase.lines.every((line) => line.category.isAsset)
		: purchase.category.isAsset;
	let party: Party;
	if (purchase.claimantName) {
		party = { accountCode: accounts.expenseClaims, auxLabel: purchase.claimantName };
	} else if (purchase.contact) {
		party = {
			accountCode: assetOnly ? accounts.assetSupplier : accounts.supplier,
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
			lines: splitInvoice(
				purchase.lines.length
					? purchase.lines.map((line) => ({
							accountCode: line.category.accountCode,
							cents: line.amountCents
						}))
					: [{ accountCode: purchase.category.accountCode, cents: purchase.amountCents }],
				party,
				purchase.amountCents
			)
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

const linesOf = (input: PurchaseInput): SplitLine[] =>
	input.lines ?? [
		{
			label: '',
			amountCents: input.amountCents,
			categoryId: input.categoryId,
			axisValueId: input.axisValueId ?? null,
			serviceStart: '',
			serviceEnd: ''
		}
	];

const purchaseData = ({ lines, axisValueId, ...input }: PurchaseInput) => {
	void lines;
	void axisValueId;
	return input;
};

async function writeLines(tx: Tx, purchaseId: number, lines: SplitLine[]) {
	await tx.purchaseLine.deleteMany({ where: { purchaseId } });
	await tx.purchaseLine.createMany({
		data: lines.map((line, index) => ({ ...line, purchaseId, position: index + 1 }))
	});
}

function validate(input: PurchaseInput) {
	if (input.amountCents === 0) throw new BusinessError('Le montant ne peut pas être nul.');
	const problem = splitProblem(input.amountCents, linesOf(input));
	if (problem) throw new BusinessError(problem);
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
	const lines = linesOf(input);
	const purchase = await tx.purchase.create({
		data: {
			...purchaseData(input),
			categoryId: mainCategoryId(lines),
			dueDate: input.dueDate ?? addDays(input.invoiceDate, 30),
			number
		}
	});
	await writeLines(tx, purchase.id, lines);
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

/** An expense shared over several categories keeps its shares when the rest of the form is saved */
async function withKeptLines(
	tx: Tx,
	before: { id: number; amountCents: number; categoryId: number },
	input: PurchaseInput
): Promise<PurchaseInput> {
	if (input.lines) return input;
	const existing = await tx.purchaseLine.findMany({
		where: { purchaseId: before.id },
		orderBy: { position: 'asc' }
	});
	if (existing.length === 0) return input;
	if (existing.length === 1) {
		const [only] = existing;
		return {
			...input,
			lines: [
				{
					label: only!.label,
					amountCents: input.amountCents,
					categoryId: input.categoryId,
					axisValueId: input.axisValueId === undefined ? only!.axisValueId : input.axisValueId,
					serviceStart: only!.serviceStart,
					serviceEnd: only!.serviceEnd
				}
			]
		};
	}
	if (before.amountCents !== input.amountCents) {
		throw new BusinessError(
			'Cette dépense est répartie sur plusieurs catégories : modifiez d’abord la répartition.'
		);
	}
	return {
		...input,
		categoryId: before.categoryId,
		lines: existing.map(
			({ label, amountCents, categoryId, axisValueId, serviceStart, serviceEnd }) => ({
				label,
				amountCents,
				categoryId,
				axisValueId,
				serviceStart,
				serviceEnd
			})
		)
	};
}

export async function updatePurchase(id: number, requested: PurchaseInput) {
	await db().$transaction(async (tx) => {
		const before = await editable(tx, id);
		const input = await withKeptLines(tx, before, requested);
		validate(input);
		const accountingFields = [
			'contactId',
			'claimantName',
			'label',
			'invoiceDate',
			'amountCents',
			'categoryId'
		] as const;
		const changed =
			Boolean(requested.lines) || accountingFields.some((field) => before[field] !== input[field]);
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
		const lines = linesOf(input);
		await assertSplitKeepsAllocations(tx, id, lines);
		await tx.purchase.update({
			where: { id },
			data: {
				...purchaseData(input),
				categoryId: mainCategoryId(lines),
				dueDate: input.dueDate ?? before.dueDate
			}
		});
		await writeLines(tx, id, lines);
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

export async function setPurchaseLines(id: number, lines: SplitLine[]) {
	const purchase = await db().purchase.findUniqueOrThrow({ where: { id } });
	await updatePurchase(id, {
		contactId: purchase.contactId,
		claimantName: purchase.claimantName,
		label: purchase.label,
		supplierRef: purchase.supplierRef,
		invoiceDate: purchase.invoiceDate,
		dueDate: purchase.dueDate,
		amountCents: purchase.amountCents,
		categoryId: purchase.categoryId,
		needsReview: purchase.needsReview,
		lines
	});
}

/** The person who advanced the money gives it up: the debt is settled against a gift to the association */
export const waiveClaim = (id: number, date: string) =>
	db().$transaction(async (tx) => {
		const purchase = await editable(tx, id);
		if (!purchase.claimantName) {
			throw new BusinessError('Seule une note de frais peut faire l’objet d’un abandon.');
		}
		if (purchase.paymentDate) throw new BusinessError('Cette note est déjà réglée.');
		return addPayment(tx, id, { paymentDate: date, paymentMethod: 'WAIVER' });
	});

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
	if (entryIds.length) await reverseSource(tx, source(id), ['BQ', 'CA', 'OD'], entryIds);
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
		include: {
			contact: true,
			category: true,
			lines: { include: { category: true }, orderBy: { position: 'asc' } },
			_count: { select: { attachments: true } }
		},
		orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }]
	});

export const getPurchase = (id: number) =>
	db().purchase.findUnique({
		where: { id },
		include: {
			contact: true,
			category: true,
			lines: { include: { category: true, axisValue: true }, orderBy: { position: 'asc' } },
			attachments: true,
			invoicePayments: { orderBy: [{ date: 'asc' }, { id: 'asc' }] }
		}
	});
