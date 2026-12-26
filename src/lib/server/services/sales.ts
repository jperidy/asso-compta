import {
	accounts,
	auxiliaryCode,
	transfer,
	receiptAccount,
	treasuryAccount,
	treasuryJournal,
	type Party
} from '#lib/domain/accounting';
import { addDays, today } from '#lib/domain/dates';
import { isSettled, lastPayment, remainingOf } from '#lib/domain/payments';
import { formatNumber, totals } from '#lib/domain/sales';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { SalesKind } from '../generated/prisma/client';
import { nextSequence, post, reverseSource } from './ledger';
import type { Payment } from './purchases';

export interface SaleLineInput {
	designation: string;
	quantityHundredths: number;
	unit: string;
	unitPriceCents: number;
	axisValueId?: number | null;
}

export interface SaleInput {
	contactId: number;
	categoryId: number;
	subject: string;
	issueDate: string;
	dueDate: string | null;
	activityStart: string;
	activityEnd: string;
	location: string;
	participants: number | null;
	minParticipants: number | null;
	discountBasisPoints: number;
	notes: string;
	axisValueId?: number | null;
	lines: SaleLineInput[];
}

const prefixes = { QUOTE: 'D', INVOICE: 'F', CREDIT_NOTE: 'A' } as const;
// Orders only come from outside tools: they are never numbered here
const prefixOf = (kind: SalesKind) => prefixes[kind as keyof typeof prefixes];
const source = (id: number) => ({ type: 'SALE', id });

export const getSale = (id: number) =>
	db().salesDocument.findUnique({
		where: { id },
		include: {
			contact: true,
			category: true,
			lines: { orderBy: { position: 'asc' } },
			attachments: true,
			source: true,
			derived: true,
			invoicePayments: { orderBy: [{ date: 'asc' }, { id: 'asc' }] }
		}
	});

export async function getCosting(id: number) {
	const document = await db().salesDocument.findUniqueOrThrow({
		where: { id },
		select: { costing: true }
	});
	return document.costing;
}

export const listSales = (kind: SalesKind, filter: { from?: string; to?: string } = {}) =>
	db().salesDocument.findMany({
		where: {
			kind: kind === 'INVOICE' ? { in: ['INVOICE', 'CREDIT_NOTE'] } : kind,
			issueDate: { gte: filter.from, lte: filter.to }
		},
		include: { contact: true },
		orderBy: [{ issueDate: 'desc' }, { id: 'desc' }]
	});

async function prepare(tx: Tx, kind: SalesKind, input: SaleInput) {
	if (input.lines.length === 0 && kind !== 'QUOTE') {
		throw new BusinessError('Ajoutez au moins une ligne.');
	}
	if (input.discountBasisPoints < 0 || input.discountBasisPoints > 10000) {
		throw new BusinessError('La remise doit être comprise entre 0 et 100 %.');
	}
	if (input.dueDate && input.dueDate < input.issueDate) {
		throw new BusinessError('L’échéance ne peut pas précéder la date du document.');
	}
	if (input.activityEnd && (!input.activityStart || input.activityEnd < input.activityStart)) {
		throw new BusinessError('La fin de l’activité ne peut pas précéder son début.');
	}
	if (input.participants && input.minParticipants && input.minParticipants > input.participants) {
		throw new BusinessError('L’effectif minimum ne peut pas dépasser le nombre de participants.');
	}
	const organization = await tx.organization.findUniqueOrThrow({ where: { id: 1 } });
	const delay = kind === 'QUOTE' ? organization.quoteValidityDays : organization.paymentDelayDays;
	const { lines, axisValueId, ...data } = input;
	return {
		data: {
			...data,
			dueDate: input.dueDate ?? addDays(input.issueDate, delay),
			totalCents: totals(lines, input.discountBasisPoints).totalCents
		},
		lines: lines.map((line, position) => ({
			...line,
			position,
			axisValueId: line.axisValueId ?? axisValueId ?? null
		}))
	};
}

export async function createDraft(kind: 'QUOTE' | 'INVOICE', input: SaleInput, sourceId?: number) {
	return db().$transaction(async (tx) => {
		const { data, lines } = await prepare(tx, kind, input);
		return tx.salesDocument.create({
			data: { ...data, kind, sourceId, lines: { create: lines } }
		});
	});
}

async function inStatus(tx: Tx, id: number, ...statuses: string[]) {
	const document = await tx.salesDocument.findUniqueOrThrow({
		where: { id },
		include: { contact: true, category: true, lines: { orderBy: { position: 'asc' } } }
	});
	if (document.externalSystem) {
		throw new BusinessError(
			`Cette vente vient de ${document.externalSystem} : elle se modifie dans cet outil.`
		);
	}
	if (!statuses.includes(document.status)) {
		throw new BusinessError('Cette action n’est pas possible dans l’état actuel du document.');
	}
	return document;
}

export async function updateDraft(id: number, input: SaleInput) {
	await db().$transaction(async (tx) => {
		const current = await inStatus(tx, id, 'DRAFT');
		const { data, lines } = await prepare(tx, current.kind, input);
		await tx.salesLine.deleteMany({ where: { documentId: id } });
		await tx.salesDocument.update({
			where: { id },
			data: { ...data, lines: { create: lines } }
		});
	});
}

export type SaleDetails = Omit<SaleInput, 'lines' | 'discountBasisPoints'>;

export async function updateDraftDetails(id: number, details: SaleDetails) {
	await db().$transaction(async (tx) => {
		const current = await inStatus(tx, id, 'DRAFT');
		const { data } = await prepare(tx, current.kind, {
			...details,
			discountBasisPoints: current.discountBasisPoints,
			lines: current.lines
		});
		await tx.salesDocument.update({ where: { id }, data });
	});
}

export async function setDraftLines(id: number, lines: SaleLineInput[]) {
	await db().$transaction(async (tx) => {
		const current = await inStatus(tx, id, 'DRAFT');
		await tx.salesLine.deleteMany({ where: { documentId: id } });
		await tx.salesDocument.update({
			where: { id },
			data: {
				totalCents: totals(lines, current.discountBasisPoints).totalCents,
				lines: { create: lines.map((line, position) => ({ ...line, position })) }
			}
		});
	});
}

export async function setDraftPricing(
	id: number,
	pricing: {
		discountBasisPoints: number;
		participants: number | null;
		minParticipants: number | null;
	}
) {
	await db().$transaction(async (tx) => {
		const current = await inStatus(tx, id, 'DRAFT');
		if (pricing.discountBasisPoints < 0 || pricing.discountBasisPoints > 10000) {
			throw new BusinessError('La remise doit être comprise entre 0 et 100 %.');
		}
		if (
			pricing.participants &&
			pricing.minParticipants &&
			pricing.minParticipants > pricing.participants
		) {
			throw new BusinessError('L’effectif minimum ne peut pas dépasser le nombre de participants.');
		}
		await tx.salesDocument.update({
			where: { id },
			data: {
				...pricing,
				totalCents: totals(current.lines, pricing.discountBasisPoints).totalCents
			}
		});
	});
}

export async function deleteDraft(id: number) {
	await db().$transaction(async (tx) => {
		const draft = await inStatus(tx, id, 'DRAFT');
		await tx.salesDocument.delete({ where: { id } });
		if (draft.sourceId) {
			await tx.salesDocument.updateMany({
				where: { id: draft.sourceId, kind: 'QUOTE', status: 'INVOICED' },
				data: { status: 'ACCEPTED' }
			});
		}
	});
}

export const saveCosting = (id: number, costing: string) =>
	db().salesDocument.update({ where: { id }, data: { costing } });

const client = (contact: { id: number; name: string }): Party => ({
	accountCode: accounts.client,
	auxCode: auxiliaryCode('C', contact.id),
	auxLabel: contact.name
});

async function issueDocument(tx: Tx, id: number) {
	const document = await inStatus(tx, id, 'DRAFT');
	const latest = await tx.salesDocument.findFirst({
		where: { kind: document.kind, counter: document.counter, number: { not: null } },
		orderBy: { issueDate: 'desc' }
	});
	if (document.kind !== 'QUOTE' && latest && document.issueDate < latest.issueDate) {
		throw new BusinessError(
			'La date doit être égale ou postérieure à celle du dernier document émis (numérotation chronologique).'
		);
	}
	if (document.kind === 'QUOTE' && document.lines.length === 0) {
		throw new BusinessError('Ajoutez au moins un produit avant de valider le devis.');
	}
	const year = document.issueDate.slice(0, 4);
	const series = document.counter ? 'COUNTER' : document.kind;
	const sequence = await nextSequence(tx, `${series}:${year}`);
	const number = formatNumber(document.counter ? 'T' : prefixOf(document.kind), year, sequence);
	const organization = await tx.organization.findUniqueOrThrow({ where: { id: 1 } });
	const { name, attention, address, zipCode, city, email, siret } = document.contact;
	const issuer = {
		...organization,
		logo: undefined,
		smtpHost: undefined,
		smtpPort: undefined,
		smtpSecure: undefined,
		smtpUser: undefined,
		smtpFrom: undefined
	};
	await tx.salesDocument.update({
		where: { id },
		data: {
			number,
			status: 'ISSUED',
			issuedSnapshot: JSON.stringify({
				issuer,
				recipient: { name, attention, address, zipCode, city, email, siret }
			})
		}
	});
	if (document.kind === 'QUOTE') return;
	if (document.totalCents <= 0) throw new BusinessError('Le total doit être positif.');
	const income = { accountCode: document.category.accountCode };
	const party = client(document.contact);
	await post(
		tx,
		{
			journal: 'VE',
			date: document.issueDate,
			label: `${document.contact.name} - ${document.subject}`,
			pieceRef: number,
			pieceDate: document.issueDate,
			lines:
				document.kind === 'CREDIT_NOTE'
					? transfer(income, party, document.totalCents)
					: transfer(party, income, document.totalCents)
		},
		source(id)
	);
	if (document.kind === 'INVOICE' && document.sourceId) {
		await carryDeposits(tx, document.sourceId, id);
		await settle(tx, id);
	}
}

export const issue = (id: number) => db().$transaction((tx) => issueDocument(tx, id));

export async function answerQuote(id: number, accepted: boolean) {
	await db().$transaction(async (tx) => {
		const quote = await inStatus(tx, id, 'ISSUED', 'ACCEPTED', 'REFUSED');
		if (quote.kind !== 'QUOTE') throw new BusinessError('Ce document n’est pas un devis.');
		await tx.salesDocument.update({
			where: { id },
			data: { status: accepted ? 'ACCEPTED' : 'REFUSED' }
		});
	});
}

type Loaded = Awaited<ReturnType<typeof inStatus>>;

const copyOf = (document: Loaded) => ({
	contactId: document.contactId,
	categoryId: document.categoryId,
	subject: document.subject,
	activityStart: document.activityStart,
	activityEnd: document.activityEnd,
	location: document.location,
	participants: document.participants,
	minParticipants: document.minParticipants,
	discountBasisPoints: document.discountBasisPoints,
	notes: document.notes,
	totalCents: document.totalCents,
	sourceId: document.id,
	lines: {
		create: document.lines.map(
			({ position, designation, quantityHundredths, unit, unitPriceCents, axisValueId }) => ({
				position,
				designation,
				quantityHundredths,
				unit,
				unitPriceCents,
				axisValueId
			})
		)
	}
});

const heldElsewhere = new BusinessError(
	'Ce chèque a été remis en banque : annulez d’abord la remise.'
);

/** Money received before the invoice exists: kept as an advance until the quote becomes an invoice */
export const payDeposit = (id: number, payment: Payment) =>
	db().$transaction(async (tx) => {
		const quote = await inStatus(tx, id, 'ISSUED', 'ACCEPTED');
		if (quote.kind !== 'QUOTE') throw new BusinessError('Un acompte se verse sur un devis.');
		const before = await tx.invoicePayment.findMany({ where: { salesDocumentId: id } });
		const left = remainingOf(quote.totalCents, before);
		const amountCents = payment.amountCents ?? left;
		if (amountCents <= 0 || amountCents > left) {
			throw new BusinessError('L’acompte doit être positif et ne pas dépasser le total du devis.');
		}
		const entry = await post(
			tx,
			{
				journal: treasuryJournal(payment.paymentMethod),
				date: payment.paymentDate,
				label: `Acompte ${quote.contact.name} - ${quote.subject}`,
				pieceRef: quote.number!,
				pieceDate: quote.issueDate,
				lines: transfer(
					{ accountCode: heldAccount(payment.paymentMethod, false) },
					{ ...client(quote.contact), accountCode: accounts.customerAdvance },
					amountCents
				)
			},
			source(id)
		);
		return tx.invoicePayment.create({
			data: {
				salesDocumentId: id,
				date: payment.paymentDate,
				method: payment.paymentMethod,
				amountCents,
				reference: payment.paymentReference ?? '',
				entryId: entry.id,
				inHand: payment.paymentMethod === 'CHEQUE'
			}
		});
	});

export const unpayDeposit = (id: number, paymentId: number) =>
	db().$transaction(async (tx) => {
		await inStatus(tx, id, 'ISSUED', 'ACCEPTED');
		const payment = await tx.invoicePayment.findFirst({
			where: { id: paymentId, salesDocumentId: id }
		});
		if (!payment) throw new BusinessError('Cet acompte n’existe plus.');
		if (payment.depositOperationId) throw heldElsewhere;
		if (payment.entryId) await reverseSource(tx, source(id), ['BQ', 'CA'], [payment.entryId]);
		await tx.invoicePayment.delete({ where: { id: paymentId } });
	});

/** The deposits of the quote become payments of its invoice, the advance being cleared against the customer */
async function carryDeposits(tx: Tx, quoteId: number, invoiceId: number) {
	const deposits = await tx.invoicePayment.findMany({ where: { salesDocumentId: quoteId } });
	if (!deposits.length) return;
	await tx.bankMatch.updateMany({
		where: { salesDocumentId: quoteId },
		data: { salesDocumentId: invoiceId }
	});
	const invoice = await tx.salesDocument.findUniqueOrThrow({
		where: { id: invoiceId },
		include: { contact: true }
	});
	const covered = Math.min(
		invoice.totalCents,
		deposits.reduce((sum, deposit) => sum + deposit.amountCents, 0)
	);
	let left = covered;
	for (const deposit of deposits) {
		const amountCents = Math.min(deposit.amountCents, left);
		if (amountCents <= 0) break;
		left -= amountCents;
		const entry = await post(
			tx,
			{
				journal: 'OD',
				date: invoice.issueDate,
				label: `Acompte imputé ${invoice.contact.name} - ${invoice.subject}`,
				pieceRef: invoice.number ?? '',
				pieceDate: invoice.issueDate,
				lines: transfer(
					{ ...client(invoice.contact), accountCode: accounts.customerAdvance },
					client(invoice.contact),
					amountCents
				)
			},
			source(invoiceId)
		);
		await tx.invoicePayment.create({
			data: {
				salesDocumentId: invoiceId,
				date: deposit.date,
				method: deposit.method,
				amountCents,
				reference: deposit.reference || 'Acompte',
				entryId: entry.id,
				inHand: deposit.inHand,
				depositOperationId: deposit.depositOperationId
			}
		});
		if (deposit.inHand && !deposit.depositOperationId) {
			await tx.invoicePayment.update({ where: { id: deposit.id }, data: { inHand: false } });
		}
	}
}

export async function invoiceFromQuote(id: number) {
	return db().$transaction(async (tx) => {
		const quote = await inStatus(tx, id, 'ISSUED', 'ACCEPTED');
		if (quote.kind !== 'QUOTE') throw new BusinessError('Ce document n’est pas un devis.');
		const organization = await tx.organization.findUniqueOrThrow({ where: { id: 1 } });
		const issueDate = today();
		await tx.salesDocument.update({ where: { id }, data: { status: 'INVOICED' } });
		return tx.salesDocument.create({
			data: {
				...copyOf(quote),
				kind: 'INVOICE',
				issueDate,
				dueDate: addDays(issueDate, organization.paymentDelayDays)
			}
		});
	});
}

/** A new draft with the same client, subject and lines, dated today: for what is sold again and again */
export async function duplicateSale(id: number) {
	return db().$transaction(async (tx) => {
		const document = await tx.salesDocument.findUniqueOrThrow({
			where: { id },
			include: { contact: true, category: true, lines: { orderBy: { position: 'asc' } } }
		});
		if (document.externalSystem || !['QUOTE', 'INVOICE'].includes(document.kind)) {
			throw new BusinessError('Seul un devis ou une facture de cette application se duplique.');
		}
		const organization = await tx.organization.findUniqueOrThrow({ where: { id: 1 } });
		const issueDate = today();
		const delay =
			document.kind === 'QUOTE' ? organization.quoteValidityDays : organization.paymentDelayDays;
		return tx.salesDocument.create({
			data: {
				...copyOf(document),
				sourceId: undefined,
				kind: document.kind,
				issueDate,
				dueDate: addDays(issueDate, delay)
			}
		});
	});
}

export async function cancelInvoice(id: number) {
	return db().$transaction(async (tx) => {
		const invoice = await inStatus(tx, id, 'ISSUED');
		if (
			invoice.kind !== 'INVOICE' ||
			(await tx.invoicePayment.count({ where: { salesDocumentId: id } }))
		)
			throw new BusinessError('Seule une facture non réglée peut être annulée.');
		const issueDate = today();
		const creditNote = await tx.salesDocument.create({
			data: { ...copyOf(invoice), kind: 'CREDIT_NOTE', issueDate, dueDate: issueDate }
		});
		await issueDocument(tx, creditNote.id);
		await tx.salesDocument.update({ where: { id }, data: { status: 'CANCELLED' } });
		return creditNote;
	});
}

/** Only the counter's holiday vouchers wait on 5118: their ANCV refund is matched from Banque › Encaissements */
const heldAccount = (method: string, counter: boolean) =>
	method === 'HOLIDAY_VOUCHER' && !counter ? treasuryAccount(method) : receiptAccount(method);

export const payInvoice = (id: number, payment: Payment) =>
	db().$transaction((tx) => payInvoiceIn(tx, id, payment));

/** Records one payment; the invoice is paid once the payments cover its total */
export async function payInvoiceIn(tx: Tx, id: number, payment: Payment, matchId?: number) {
	const invoice = await inStatus(tx, id, 'ISSUED');
	if (invoice.kind !== 'INVOICE') throw new BusinessError('Seule une facture peut être encaissée.');
	const before = await tx.invoicePayment.findMany({ where: { salesDocumentId: id } });
	const left = remainingOf(invoice.totalCents, before);
	const amountCents = payment.amountCents ?? left;
	if (amountCents <= 0 || amountCents > left) {
		throw new BusinessError(
			'Le montant encaissé doit être positif et ne pas dépasser le reste dû.'
		);
	}
	const entry = await post(
		tx,
		{
			journal: treasuryJournal(payment.paymentMethod),
			date: payment.paymentDate,
			label: `Encaissement ${invoice.contact.name} - ${invoice.subject}`,
			pieceRef: invoice.number!,
			pieceDate: invoice.issueDate,
			lines: transfer(
				{
					accountCode: matchId
						? treasuryAccount(payment.paymentMethod)
						: heldAccount(payment.paymentMethod, invoice.counter)
				},
				client(invoice.contact),
				amountCents
			)
		},
		source(id)
	);
	const row = await tx.invoicePayment.create({
		data: {
			salesDocumentId: id,
			date: payment.paymentDate,
			method: payment.paymentMethod,
			amountCents,
			reference: payment.paymentReference ?? '',
			entryId: entry.id,
			matchId: matchId ?? null,
			inHand: !matchId && payment.paymentMethod === 'CHEQUE'
		}
	});
	await settle(tx, id);
	return row;
}

/** The invoice is paid, with the date and method of its last payment, once the payments cover it */
async function settle(tx: Tx, id: number) {
	const invoice = await tx.salesDocument.findUniqueOrThrow({ where: { id } });
	const payments = await tx.invoicePayment.findMany({ where: { salesDocumentId: id } });
	const last = isSettled(invoice.totalCents, payments) ? lastPayment(payments) : undefined;
	await tx.salesDocument.update({
		where: { id },
		data: {
			status: last ? 'PAID' : 'ISSUED',
			paymentDate: last?.date ?? null,
			paymentMethod: last?.method ?? null
		}
	});
}

/** Cancels one payment, or all of them */
export const unpayInvoice = (id: number, paymentId?: number) =>
	db().$transaction(async (tx) => {
		if (await tx.bankMatch.count({ where: { salesDocumentId: id } })) {
			throw new BusinessError(
				'Ce règlement est rapproché d’une opération bancaire : annulez d’abord le rapprochement.'
			);
		}
		await unpayInvoiceIn(tx, id, paymentId);
	});

export async function unpayInvoiceIn(tx: Tx, id: number, paymentId?: number) {
	await inStatus(tx, id, 'PAID', 'ISSUED');
	const payments = await tx.invoicePayment.findMany({
		where: { salesDocumentId: id, ...(paymentId && { id: paymentId }) }
	});
	if (!payments.length) throw new BusinessError('Il n’y a aucun règlement à annuler.');
	if (payments.some((payment) => payment.depositOperationId)) throw heldElsewhere;
	const entryIds = payments.flatMap((p) => (p.entryId ? [p.entryId] : []));
	if (entryIds.length) await reverseSource(tx, source(id), ['BQ', 'CA', 'OD'], entryIds);
	await tx.invoicePayment.deleteMany({ where: { id: { in: payments.map((p) => p.id) } } });
	await settle(tx, id);
}

export async function setSequenceStart(kind: SalesKind, year: string, next: number) {
	const used = await db().salesDocument.count({
		where: { kind, number: { startsWith: `${prefixOf(kind)}${year}-` } }
	});
	if (used) throw new BusinessError('La numérotation de cette année a déjà commencé.');
	const key = `${kind}:${year}`;
	await db().sequence.upsert({ where: { key }, create: { key, next }, update: { next } });
}

export interface CounterSale {
	issueDate: string;
	contactId: number;
	categoryId: number;
	lines: SaleLineInput[];
	paymentMethod: Payment['paymentMethod'];
}

/** A sale at the counter: the document is created, numbered in its own series and paid in one go */
export const sellAtCounter = (input: CounterSale) =>
	db().$transaction(async (tx) => {
		const { data, lines } = await prepare(tx, 'INVOICE', {
			contactId: input.contactId,
			categoryId: input.categoryId,
			subject: 'Vente au comptoir',
			issueDate: input.issueDate,
			dueDate: input.issueDate,
			activityStart: '',
			activityEnd: '',
			location: '',
			participants: null,
			minParticipants: null,
			discountBasisPoints: 0,
			notes: '',
			lines: input.lines
		});
		if (data.totalCents <= 0) throw new BusinessError('Ajoutez au moins un article.');
		const { id } = await tx.salesDocument.create({
			data: { ...data, kind: 'INVOICE', counter: true, lines: { create: lines } }
		});
		await issueDocument(tx, id);
		await payInvoiceIn(tx, id, {
			paymentDate: input.issueDate,
			paymentMethod: input.paymentMethod
		});
		return id;
	});
