import { accounts, transfer } from '#lib/domain/accounting';
import { matchCredits, type BankCredit, type OpenPayment } from '#lib/domain/payment-matching';
import type { ReceiptMethodCode } from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { post } from './ledger';

const matchable = ['CARD', 'CHEQUE', 'TRANSFER', 'HOLIDAY_VOUCHER'] as const;

const openCredit = {
	amountCents: { gt: 0 },
	ignored: false,
	posted: false,
	matches: { none: {} },
	account: { accountCode: '512' }
} as const;

async function load(tx: Tx, oldestFirst = false) {
	const [lines, payments] = await Promise.all([
		tx.bankTransaction.findMany({ where: openCredit, orderBy: { date: 'asc' } }),
		tx.salesPayment.findMany({
			where: { transactionId: null, method: { in: [...matchable] } },
			include: { document: { select: { externalRef: true, contact: { select: { name: true } } } } },
			orderBy: { date: 'asc' }
		})
	]);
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
		invoiceRef: payment.invoiceRef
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
	await tx.bankMatch.create({ data: { transactionId } });
	await tx.salesPayment.updateMany({
		where: { id: { in: paymentIds } },
		data: { transactionId, linkSource: source }
	});
	await payInCheques(tx, transactionId, paymentIds);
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
		const payments = await tx.salesPayment.findMany({
			where: { id: { in: paymentIds }, transactionId: null }
		});
		if (!payments.length || payments.length !== new Set(paymentIds).size) {
			throw new BusinessError('Ces paiements ne sont plus disponibles.');
		}
		if (payments.reduce((sum, payment) => sum + payment.amountCents, 0) !== line.amountCents) {
			throw new BusinessError(
				'Le total des paiements ne correspond pas au montant de l’opération.'
			);
		}
		await link(tx, transactionId, paymentIds, 'MANUAL');
	});
