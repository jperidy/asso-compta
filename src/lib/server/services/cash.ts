import { accounts, transfer } from '#lib/domain/accounting';
import { cashPairDays, isNearMove } from '#lib/domain/cash-pairs';
import { looksLikeCash, parseCashWords } from '#lib/domain/cash-words';
import { addDays, formatDate } from '#lib/domain/dates';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { cashAlertDays, cashWordsText } from '../organization';
import { nextSequence, post, reverseSource } from './ledger';
import { payPurchaseIn } from './purchases';
import { payInvoiceIn } from './sales';

export type MovementKind =
	| 'invoice'
	| 'expense'
	| 'income'
	| 'deposit'
	| 'withdrawal'
	| 'pendingIn'
	| 'pendingOut'
	| 'count'
	| 'other';

/** The balance brought into a new year repeats the movements of the years before, which are summed too */
const notCarried = { sourceType: { not: 'CARRYFORWARD' } };

/** What the cash account holds on a day: the sum of its journal lines, cancelled entries included */
export async function cashBalance(tx: Tx, upTo?: string) {
	const lines = await tx.journalLine.findMany({
		where: {
			accountCode: accounts.cash,
			entry: { ...notCarried, ...(upTo && { date: { lte: upTo } }) }
		},
		select: { debitCents: true, creditCents: true }
	});
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
}

function kindOf(entry: {
	sourceType: string;
	lines: { accountCode: string; debitCents: number; creditCents: number }[];
}): MovementKind {
	const cash = entry.lines
		.filter((l) => l.accountCode === accounts.cash)
		.reduce((sum, l) => sum + l.debitCents - l.creditCents, 0);
	const has = (code: string) => entry.lines.some((l) => l.accountCode === code);
	if (entry.sourceType === 'CASHCOUNT') return 'count';
	if (entry.sourceType === 'SALE') return 'invoice';
	// A bank line booked against the cash account: a deposit or a withdrawal
	if (entry.sourceType === 'BANK') return cash > 0 ? 'withdrawal' : 'deposit';
	if (entry.sourceType === 'PURCHASE') return 'expense';
	if (entry.sourceType === 'OPERATION') {
		if (has(accounts.suspense)) return cash > 0 ? 'pendingIn' : 'pendingOut';
		if (has(accounts.bank)) return cash > 0 ? 'withdrawal' : 'deposit';
		return 'income';
	}
	return 'other';
}

/** Imported history lines identified as cash movements: they post nothing */
export const identifiedHistory = () =>
	db().bankTransaction.findMany({
		where: { archived: true, cashTransfer: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});

export const refuseCashProposal = (id: number, refused = true) =>
	db().bankTransaction.update({ where: { id }, data: { cashRefused: refused } });

export const refusedProposals = () =>
	db().bankTransaction.findMany({
		where: { cashRefused: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});

export const clearIdentification = (id: number) =>
	db().bankTransaction.update({ where: { id }, data: { cashTransfer: false } });

/** Deposits and withdrawals written by hand, with the day of the line of the statement linked to each */
async function handCashMoves(inside?: Tx) {
	const client = inside ?? db();
	const [entries, matches] = await Promise.all([
		client.journalEntry.findMany({
			where: {
				sourceType: 'OPERATION',
				reversesId: null,
				reversedBy: null,
				AND: [
					{ lines: { some: { accountCode: accounts.cash } } },
					{ lines: { some: { accountCode: accounts.bank } } }
				]
			},
			include: { lines: true },
			orderBy: [{ date: 'asc' }, { id: 'asc' }]
		}),
		client.bankMatch.findMany({
			where: { operationId: { not: null } },
			select: { operationId: true, transaction: { select: { date: true } } }
		})
	]);
	const linked = new Map(matches.map((match) => [match.operationId, match.transaction.date]));
	return entries.map((entry) => ({
		operationId: entry.sourceId,
		date: entry.date,
		label: entry.label,
		linkedOn: linked.get(entry.sourceId) ?? null,
		amountCents: entry.lines
			.filter((line) => line.accountCode === accounts.bank)
			.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0)
	}));
}

/** Those that no line of the statement has been linked to yet */
export const unlinkedCashMoves = async (inside?: Tx) =>
	(await handCashMoves(inside)).filter((move) => move.linkedOn === null);

/** Written in the books by that day, and not yet on the statement that day */
export const cashInTransit = async (day: string) =>
	(await handCashMoves()).filter(
		(move) => move.date <= day && (move.linkedOn === null || move.linkedOn > day)
	);

/** The latest count made that day or after: it proved the balance, which an earlier entry changes */
export const countSince = (date: string, inside?: Tx) =>
	(inside ?? db()).cashCount.findFirst({
		where: { cancelledAt: null, date: { gte: date } },
		orderBy: { date: 'desc' }
	});

/** Movements between the cash and the bank already in the books that may be the one being entered */
export async function sameCashMoves(move: { date: string; amountCents: number }) {
	const { movements } = await cashBook();
	return movements.filter(
		(m) =>
			(m.kind === 'deposit' || m.kind === 'withdrawal') &&
			isNearMove({ date: m.date, amountCents: -m.cents }, move)
	);
}

/**
 * Every bank line still to be handled that reads like cash: the deposit machine, a withdrawal...
 * `also`: lines asked for by number, whatever their label.
 */
export async function cashTransferSuggestions(also: number[] = []) {
	const lines = await db().bankTransaction.findMany({
		where: {
			posted: false,
			ignored: false,
			cashTransfer: false,
			OR: [{ cashRefused: false }, { id: { in: also } }],
			matches: { none: {} },
			account: { accountCode: accounts.bank }
		},
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	const words = parseCashWords(await cashWordsText());
	const moves = await unlinkedCashMoves();
	return lines
		.filter((line) => also.includes(line.id) || looksLikeCash(line.label, words))
		.map((line) => ({
			id: line.id,
			date: line.date,
			label: line.label,
			amountCents: line.amountCents,
			history: line.archived,
			/** Written by hand already: linked to the line, not booked a second time */
			moves: line.archived ? [] : moves.filter((move) => isNearMove(line, move))
		}));
}

/**
 * What the menu counts for the cash: movements waiting for their reason, and counts to explain.
 * The same as `cashBook`, without reading every movement of the books on each page.
 */
export async function cashTodoCount() {
	const [pending, counts] = await Promise.all([
		db().journalEntry.count({
			where: {
				sourceType: 'OPERATION',
				reversesId: null,
				reversedBy: null,
				AND: [
					{ lines: { some: { accountCode: accounts.cash } } },
					{ lines: { some: { accountCode: accounts.suspense } } }
				]
			}
		}),
		db().cashCount.findMany({
			where: { cancelledAt: null },
			select: { countedCents: true, expectedCents: true, note: true }
		})
	]);
	return (
		pending + counts.filter((c) => c.countedCents !== c.expectedCents && !c.note.trim()).length
	);
}

export async function cashBook() {
	const [entries, counts, balanceCents] = await Promise.all([
		db().journalEntry.findMany({
			where: {
				...notCarried,
				lines: { some: { accountCode: accounts.cash } },
				reversesId: null,
				reversedBy: null
			},
			include: { lines: true },
			orderBy: [{ date: 'asc' }, { id: 'asc' }]
		}),
		db().cashCount.findMany({
			where: { cancelledAt: null },
			orderBy: [{ date: 'desc' }, { id: 'desc' }]
		}),
		db().$transaction((tx) => cashBalance(tx))
	]);
	let running = 0;
	const movements = entries
		.map((entry) => {
			const cents = entry.lines
				.filter((line) => line.accountCode === accounts.cash)
				.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
			running += cents;
			return {
				id: entry.id,
				date: entry.date,
				label: entry.label,
				cents,
				balanceCents: running,
				kind: kindOf(entry),
				sourceType: entry.sourceType,
				sourceId: entry.sourceId
			};
		})
		.reverse();
	const cashLike = (await cashTransferSuggestions()).filter((line) => !line.history).slice(0, 20);
	return {
		balanceCents,
		cashLike,
		movements,
		pending: movements.filter((m) => m.kind === 'pendingIn' || m.kind === 'pendingOut'),
		counts: counts.map((c) => ({
			...c,
			gapCents: c.countedCents - c.expectedCents,
			needsNote: c.countedCents !== c.expectedCents && !c.note.trim()
		}))
	};
}

/** The counted amount replaces what the books say: the gap is posted, never hidden */
export async function countCash(input: { date: string; countedCents: number; note: string }) {
	if (input.countedCents < 0)
		throw new BusinessError('Le montant compté ne peut pas être négatif.');
	return db().$transaction(async (tx) => {
		const expectedCents = await cashBalance(tx, input.date);
		const count = await tx.cashCount.create({
			data: {
				date: input.date,
				expectedCents,
				countedCents: input.countedCents,
				note: input.note
			}
		});
		const gap = input.countedCents - expectedCents;
		if (gap) {
			const number = await nextSequence(tx, 'cashcount');
			const cash = { accountCode: accounts.cash };
			await post(
				tx,
				{
					journal: 'CA',
					date: input.date,
					label: `Écart de caisse du ${formatDate(input.date)}`,
					pieceRef: `CC-${String(number).padStart(5, '0')}`,
					pieceDate: input.date,
					lines:
						gap > 0
							? transfer(cash, { accountCode: accounts.gapIncome }, gap)
							: transfer({ accountCode: accounts.gapExpense }, cash, -gap)
				},
				{ type: 'CASHCOUNT', id: count.id }
			);
		}
		return count;
	});
}

export const explainCount = (id: number, note: string) =>
	db().cashCount.update({ where: { id }, data: { note } });

export const cancelCount = (id: number) =>
	db().$transaction(async (tx) => {
		const count = await tx.cashCount.findUniqueOrThrow({ where: { id } });
		if (count.cancelledAt) throw new BusinessError('Ce comptage est déjà annulé.');
		await reverseSource(tx, { type: 'CASHCOUNT', id });
		await tx.cashCount.update({ where: { id }, data: { cancelledAt: new Date() } });
	});

export const getCount = (id: number) => db().cashCount.findUnique({ where: { id } });

/** Cash that waited for its reason is tied to an invoice or an expense: the waiting entry is cancelled */
export async function allocatePending(
	operationId: number,
	target: { type: 'sale' | 'purchase'; id: number }
) {
	await db().$transaction(async (tx) => {
		const entry = await tx.journalEntry.findFirst({
			where: {
				sourceType: 'OPERATION',
				sourceId: operationId,
				reversesId: null,
				reversedBy: null,
				lines: { some: { accountCode: accounts.suspense } }
			},
			include: { lines: true }
		});
		if (!entry) throw new BusinessError('Ce mouvement n’est plus en attente.');
		const cash = entry.lines.find((l) => l.accountCode === accounts.cash)!;
		const incoming = cash.debitCents > 0;
		if (incoming !== (target.type === 'sale')) {
			throw new BusinessError(
				incoming
					? 'De l’argent reçu se rattache à une facture client.'
					: 'De l’argent versé se rattache à une dépense.'
			);
		}
		await reverseSource(tx, { type: 'OPERATION', id: operationId });
		const payment = {
			paymentDate: entry.date,
			paymentMethod: 'CASH' as const,
			amountCents: incoming ? cash.debitCents : cash.creditCents
		};
		if (target.type === 'sale') await payInvoiceIn(tx, target.id, payment);
		else await payPurchaseIn(tx, target.id, payment);
	});
}

/** Documents that cash can pay: what is left to pay or to collect */
export async function openForCash() {
	const [purchases, sales] = await Promise.all([
		db().purchase.findMany({
			where: { cancelledAt: null, paymentDate: null },
			include: { contact: true, invoicePayments: true },
			orderBy: { invoiceDate: 'desc' }
		}),
		db().salesDocument.findMany({
			where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' },
			include: { contact: true, invoicePayments: true },
			orderBy: { issueDate: 'desc' }
		})
	]);
	return { purchases, sales };
}

/** What the cash book still owes an explanation for, and since when it is too long */
export async function cashControls(now: string, upTo?: string) {
	const [book, days, moves, banks] = await Promise.all([
		cashBook(),
		cashAlertDays(),
		unlinkedCashMoves(),
		db().bankAccount.count()
	]);
	const limit = addDays(now, -days);
	const within = <T extends { date: string }>(rows: T[]) =>
		upTo ? rows.filter((row) => row.date <= upTo) : rows;
	const flag = <T extends { date: string }>(rows: T[]) =>
		within(rows).map((row) => ({ ...row, late: row.date < limit }));
	const entries = flag(book.movements.filter((m) => m.kind === 'pendingIn'));
	const exits = flag(book.movements.filter((m) => m.kind === 'pendingOut'));
	const waitingBank = flag(book.cashLike);
	return {
		days,
		entries,
		exits,
		waitingBank,
		/** Written by hand and never seen by the bank: a slip, a deposit made elsewhere, or money lost */
		unseen: banks
			? within(moves).map((move) => ({ ...move, late: move.date < addDays(now, -cashPairDays) }))
			: [],
		unexplainedCounts: within(book.counts.filter((c) => c.needsNote)),
		late: [...entries, ...exits].filter((row) => row.late).length
	};
}
