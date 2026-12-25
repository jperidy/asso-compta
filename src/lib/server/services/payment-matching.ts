import { accounts, transfer } from '#lib/domain/accounting';
import {
	bookedTwice,
	matchCredits,
	type BankCredit,
	type OpenPayment
} from '#lib/domain/payment-matching';
import type { ReceiptMethodCode } from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { undoIn } from './bank';
import { post } from './ledger';

const matchable = ['CARD', 'CHEQUE', 'TRANSFER', 'HOLIDAY_VOUCHER'] as const;
/** What the sales counter takes that reaches the bank on its own; its cheques go through a deposit */
const counterMatchable = ['CARD', 'TRANSFER', 'HOLIDAY_VOUCHER'] as const;

const openCredit = {
	amountCents: { gt: 0 },
	ignored: false,
	posted: false,
	matches: { none: {} },
	account: { accountCode: '512' }
} as const;

async function load(tx: Tx, oldestFirst = false) {
	const [lines, imported, ticketed] = await Promise.all([
		tx.bankTransaction.findMany({ where: openCredit, orderBy: { date: 'asc' } }),
		tx.salesPayment.findMany({
			where: { transactionId: null, method: { in: [...matchable] } },
			include: { document: { select: { externalRef: true, contact: { select: { name: true } } } } },
			orderBy: { date: 'asc' }
		}),
		tx.invoicePayment.findMany({
			where: {
				method: { in: [...counterMatchable] },
				salesDocument: { counter: true, status: 'PAID', bankMatches: { none: {} } }
			},
			include: { salesDocument: { select: { number: true, contact: { select: { name: true } } } } },
			orderBy: { date: 'asc' }
		})
	]);
	// A payment taken at the counter carries the negative of its number, so that both kinds share one list
	const payments = [
		...imported,
		...ticketed.map((payment) => ({
			id: -payment.id,
			date: payment.date,
			method: payment.method,
			amountCents: payment.amountCents,
			invoiceRef: payment.salesDocument?.number ?? '',
			methodDetail: '',
			document: { externalRef: null, contact: { name: payment.salesDocument?.contact.name ?? '' } }
		}))
	];
	const credits: BankCredit[] = lines.map(({ id, date, amountCents, label }) => ({
		id,
		date,
		amountCents,
		label
	}));
	const open: OpenPayment[] = payments.map((payment) => ({
		id: payment.id,
		date: payment.date,
		amountCents: payment.amountCents,
		method: payment.method as ReceiptMethodCode,
		invoiceRef: payment.invoiceRef,
		channel: payment.methodDetail
	}));
	return { lines, payments, credits, open, matching: matchCredits(credits, open, oldestFirst) };
}

/** Bank credits that settle imported payments, alone or together: a rule must not book them as income again */
export async function settlingCreditIds() {
	const { matching } = await db().$transaction(load);
	return new Set([
		...matching.auto.map((item) => item.creditId),
		...matching.ambiguous.map((item) => item.creditId)
	]);
}

export async function proposals() {
	const { lines, payments, matching } = await db().$transaction((tx) => load(tx));
	const { matching: byAge } = await db().$transaction((tx) => load(tx, true));
	const line = new Map(lines.map((item) => [item.id, item]));
	const payment = new Map(payments.map((item) => [item.id, item]));
	const describe = (ids: number[]) =>
		ids.map((id) => {
			const item = payment.get(id)!;
			return {
				id,
				date: item.date,
				amountCents: item.amountCents,
				method: item.method,
				invoiceRef: item.invoiceRef,
				customer: item.document?.contact.name ?? ''
			};
		});
	const planned = (items: typeof matching.auto, byAge: boolean) =>
		items.map((item) => ({
			line: line.get(item.creditId)!,
			payments: describe(item.paymentIds),
			commissionCents: item.commissionCents,
			byAge
		}));
	const single = new Set(matching.auto.map((item) => item.creditId));
	return {
		/** Everything the automatic matching would link, to be read before it is validated */
		planned: [
			...planned(matching.auto, false),
			...planned(
				byAge.auto.filter((item) => !single.has(item.creditId)),
				true
			)
		].sort((a, b) => a.line.date.localeCompare(b.line.date)),
		autoCount: matching.auto.length,
		byAgeCount: byAge.auto.length - matching.auto.length,
		ambiguous: matching.ambiguous.map((item) => ({
			line: line.get(item.creditId)!,
			options: item.options.map(describe)
		})),
		unmatched: matching.unmatched.map((id) => line.get(id)!),
		unlinkedPayments: payments.length
	};
}

async function link(
	tx: Tx,
	transactionId: number,
	paymentIds: number[],
	source: 'AUTO' | 'MANUAL',
	commissionCents = 0
) {
	const imported = paymentIds.filter((id) => id > 0);
	const ticketed = paymentIds.filter((id) => id < 0).map((id) => -id);
	if (imported.length) {
		await tx.bankMatch.create({ data: { transactionId } });
		await tx.salesPayment.updateMany({
			where: { id: { in: imported } },
			data: { transactionId, linkSource: source }
		});
	}
	// Till payments were booked on the bank account when taken: the link only says the bank has received them
	for (const payment of await tx.invoicePayment.findMany({ where: { id: { in: ticketed } } })) {
		await tx.bankMatch.create({
			data: {
				transactionId,
				salesDocumentId: payment.salesDocumentId,
				amountCents: payment.amountCents
			}
		});
	}
	await payInCheques(tx, transactionId, imported);
	if (commissionCents > 0) await bookCommission(tx, transactionId, commissionCents);
}

/** The issuer keeps a commission: the payments were booked at face value, the bank received less */
async function bookCommission(tx: Tx, transactionId: number, commissionCents: number) {
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id: transactionId } });
	await post(
		tx,
		{
			journal: 'BQ',
			date: line.date,
			label: `Commission sur chèques-vacances : ${line.label}`,
			pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
			pieceDate: line.date,
			lines: transfer(
				{ accountCode: accounts.voucherCommission },
				{ accountCode: accounts.bank },
				commissionCents
			)
		},
		{ type: 'BANK', id: transactionId }
	);
	await tx.bankTransaction.update({ where: { id: transactionId }, data: { posted: true } });
}

/** Cheques kept in hand leave account 5112 for the bank the day their deposit shows on the statement */
async function payInCheques(tx: Tx, transactionId: number, paymentIds: number[]) {
	const held = await tx.salesPayment.findMany({ where: { id: { in: paymentIds }, inHand: true } });
	const total = held.reduce((sum, payment) => sum + payment.amountCents, 0);
	if (!total) return;
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id: transactionId } });
	await post(
		tx,
		{
			journal: 'BQ',
			date: line.date,
			label: `Remise de chèques : ${line.label}`,
			pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
			pieceDate: line.date,
			lines: transfer(
				{ accountCode: accounts.bank },
				{ accountCode: accounts.chequesInHand },
				total
			)
		},
		{ type: 'BANK', id: transactionId }
	);
	await tx.bankTransaction.update({ where: { id: transactionId }, data: { posted: true } });
}

export const linkAutomatically = (oldestFirst = true) =>
	db().$transaction(
		async (tx) => {
			const { matching } = await load(tx, oldestFirst);
			for (const item of matching.auto) {
				await link(tx, item.creditId, item.paymentIds, 'AUTO', item.commissionCents);
			}
			return matching.auto.length;
		},
		{ timeout: 60000 }
	);

export const linkChosen = (transactionId: number, paymentIds: number[]) =>
	db().$transaction(async (tx) => {
		const line = await tx.bankTransaction.findFirst({
			where: { id: transactionId, ...openCredit }
		});
		if (!line) throw new BusinessError('Cette opération est déjà traitée.');
		const { payments } = await load(tx);
		const wanted = payments.filter((payment) => paymentIds.includes(payment.id));
		if (!wanted.length || wanted.length !== new Set(paymentIds).size) {
			throw new BusinessError('Ces paiements ne sont plus disponibles.');
		}
		if (wanted.reduce((sum, payment) => sum + payment.amountCents, 0) !== line.amountCents) {
			throw new BusinessError(
				'Le total des paiements ne correspond pas au montant de l’opération.'
			);
		}
		await link(tx, transactionId, paymentIds, 'MANUAL');
	});

const bookedCredit = {
	NOT: { amountCents: 0 },
	OR: [{ posted: true }, { ignored: true }],
	matches: { none: {} },
	payments: { none: {} },
	account: { accountCode: '512' }
};

/** Transfers booked or ignored on the statement while the sales tool records the same payment */
export async function bookedTwiceList() {
	const [lines, payments] = await Promise.all([
		db().bankTransaction.findMany({ where: bookedCredit, orderBy: { date: 'asc' } }),
		db().salesPayment.findMany({
			where: { transactionId: null, method: 'TRANSFER', NOT: { amountCents: 0 } },
			include: { document: { select: { contact: { select: { name: true } } } } }
		})
	]);
	return bookedTwice(
		lines.map(({ id, date, amountCents, label, reference, posted }) => ({
			id,
			date,
			amountCents,
			label,
			reference,
			posted
		})),
		payments.map((payment) => ({
			id: payment.id,
			date: payment.date,
			amountCents: payment.amountCents,
			method: payment.method as ReceiptMethodCode,
			invoiceRef: payment.invoiceRef,
			customer: payment.document?.contact.name ?? ''
		}))
	);
}

/** Cancels the entry made from the statement if any (reversed, never deleted), then links the payment, which already booked the cash */
export const replaceBookedByLink = (transactionId: number, paymentId: number) =>
	db().$transaction(async (tx) => {
		const pair = (await bookedTwiceList()).find(
			(item) => item.credit.id === transactionId && item.payment.id === paymentId
		);
		if (!pair) throw new BusinessError('Ce rapprochement n’est plus proposé.');
		await undoIn(tx, transactionId);
		await link(tx, transactionId, [paymentId], 'MANUAL');
	});
