import { accounts, transfer, treasuryAccount, treasuryJournal } from '#lib/domain/accounting';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import type { PaymentMethod } from '../generated/prisma/client';
import { nextSequence, post, reverseSource } from './ledger';

export interface OperationInput {
	date: string;
	label: string;
	amountCents: number;
	method: PaymentMethod;
}

async function record(
	input: OperationInput,
	journal: 'BQ' | 'CA' | 'OD',
	debit: string,
	credit: string,
	inside?: Tx
) {
	if (input.amountCents <= 0) throw new BusinessError('Le montant doit être positif.');
	const write = async (tx: Tx) => {
		const id = await nextSequence(tx, 'operation');
		await post(
			tx,
			{
				journal,
				date: input.date,
				label: input.label,
				pieceRef: `OP-${String(id).padStart(5, '0')}`,
				pieceDate: input.date,
				lines: transfer({ accountCode: debit }, { accountCode: credit }, input.amountCents)
			},
			{ type: 'OPERATION', id }
		);
		return id;
	};
	return inside ? write(inside) : db().$transaction(write);
}

export async function recordIncome(input: OperationInput, categoryId: number, inside?: Tx) {
	const category = await (inside ?? db()).category.findUniqueOrThrow({ where: { id: categoryId } });
	if (category.kind !== 'INCOME') throw new BusinessError('Choisissez une catégorie de recette.');
	return record(
		input,
		treasuryJournal(input.method),
		treasuryAccount(input.method),
		category.accountCode,
		inside
	);
}

/** Cash that moved before anyone knows why: it waits on 471 until it is tied to an invoice */
export const recordPendingCash = (input: OperationInput, direction: 'in' | 'out') =>
	direction === 'in'
		? record(input, 'CA', accounts.cash, accounts.suspense)
		: record(input, 'CA', accounts.suspense, accounts.cash);

export const recordCashDeposit = (input: OperationInput) =>
	record(input, 'BQ', accounts.bank, accounts.cash);

export const recordCashWithdrawal = (input: OperationInput) =>
	record(input, 'CA', accounts.cash, accounts.bank);

export interface ChequeDepositInput {
	date: string;
	paymentIds: number[];
}

export const chequesInHand = () =>
	db().invoicePayment.findMany({
		where: { inHand: true, depositOperationId: null },
		include: { salesDocument: { include: { contact: true } } },
		orderBy: [{ date: 'asc' }, { id: 'asc' }]
	});

/** Cheques paid in together: one bank entry, taking them out of account 5112 */
export async function recordChequeDeposit(input: ChequeDepositInput) {
	if (!input.paymentIds.length) throw new BusinessError('Cochez au moins un chèque à remettre.');
	return db().$transaction(async (tx) => {
		const payments = await tx.invoicePayment.findMany({
			where: { id: { in: input.paymentIds }, inHand: true, depositOperationId: null }
		});
		if (payments.length !== new Set(input.paymentIds).size) {
			throw new BusinessError('Un de ces chèques n’est plus en main.');
		}
		const total = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
		const id = await nextSequence(tx, 'operation');
		await post(
			tx,
			{
				journal: 'BQ',
				date: input.date,
				label: `Remise de ${payments.length} chèque${payments.length > 1 ? 's' : ''}`,
				pieceRef: `OP-${String(id).padStart(5, '0')}`,
				pieceDate: input.date,
				lines: transfer(
					{ accountCode: accounts.bank },
					{ accountCode: accounts.chequesInHand },
					total
				)
			},
			{ type: 'OPERATION', id }
		);
		await tx.invoicePayment.updateMany({
			where: { id: { in: payments.map((payment) => payment.id) } },
			data: { depositOperationId: id }
		});
		return { id, totalCents: total };
	});
}

export const cancelOperation = (id: number) =>
	db().$transaction(async (tx) => {
		await tx.invoicePayment.updateMany({
			where: { depositOperationId: id },
			data: { depositOperationId: null }
		});
		if (await tx.bankMatch.count({ where: { operationId: id } })) {
			throw new BusinessError(
				'Ce mouvement est rapproché d’une opération bancaire : annulez d’abord le rapprochement.'
			);
		}
		await reverseSource(tx, { type: 'OPERATION', id });
	});

export const listOperations = () =>
	db().journalEntry.findMany({
		where: { sourceType: 'OPERATION', reversesId: null },
		include: { lines: true, reversedBy: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }],
		take: 200
	});
