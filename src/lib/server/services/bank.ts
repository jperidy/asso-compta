import { accounts, transfer } from '#lib/domain/accounting';
import {
	balanceHistory,
	extendHistory,
	bestRule,
	loanSplit,
	matchesPattern,
	lineState,
	guessMethod,
	matchesSearch,
	newLines,
	gapToleranceCents,
	aliasOf,
	isTied,
	obviousMatches,
	pairTransfers,
	plausible,
	rankLines,
	sumHistories,
	suggestPattern,
	usualTargets,
	type Candidate,
	dayGap,
	type LineState
} from '#lib/domain/bank';
import { cashPairGapCents, certainPairs, isNearMove } from '#lib/domain/cash-pairs';
import { formatDate } from '#lib/domain/dates';
import { formatEuros } from '#lib/domain/money';
import { isLocked, lockMessage } from '#lib/domain/lock';
import { bankShare, lastPayment } from '#lib/domain/payments';
import type { Statement, StatementLine } from '#lib/domain/ofx';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';
import { post, reverseSource } from './ledger';
import { settlingCreditIds } from './payment-matching';
import { cashTransferSuggestions, countSince, unlinkedCashMoves } from './cash';
import { amountBeforeCorrection, correctAmount, restoreAmount } from './operations';
import { payPurchaseIn, unpayPurchaseIn } from './purchases';
import { payInvoiceIn, unpayInvoiceIn } from './sales';

const source = (id: number) => ({ type: 'BANK', id });

export const historyPrefix = 'history:';

const alreadyByHand =
	'Un mouvement de caisse du même montant, à 1 € près, est déjà saisi à la main à une date proche. Si c’est le même, rapprochez-les dans « Versement ou retrait en banque » (ou annulez votre saisie si l’opération est répartie ou d’un autre compte). Sinon, indiquez que c’est un autre mouvement.';

async function ledgerAccount(tx: Tx, savings: boolean) {
	const used = new Set((await tx.bankAccount.findMany()).map((a) => a.accountCode));
	// The first current account is the one invoice payments are posted to
	if (!savings && !used.has(accounts.bank)) return accounts.bank;
	let index = 1;
	while (used.has(`5121${String(index).padStart(2, '0')}`)) index++;
	return `5121${String(index).padStart(2, '0')}`;
}

export async function importStatements(statements: Statement[]) {
	const { added, ...result } = await db().$transaction(
		async (tx) => {
			let created = 0;
			let skipped = 0;
			const added: number[] = [];
			const warnings: string[] = [];
			const { lockedUntil } = await tx.organization.findUniqueOrThrow({
				where: { id: 1 },
				select: { lockedUntil: true }
			});
			// Current accounts first, so that one of them gets the main ledger account
			for (const statement of [...statements].sort((a, b) => +a.savings - +b.savings)) {
				const { bankId, branchId, number, balanceCents, balanceDate } = statement;
				let account = await tx.bankAccount.findUnique({
					where: { bankId_branchId_number: { bankId, branchId, number } }
				});
				if (!account) {
					const accountCode = await ledgerAccount(tx, statement.savings);
					const name = `${statement.savings ? 'Compte d’épargne' : 'Compte courant'} …${number.slice(-4)}`;
					await tx.account.upsert({
						where: { code: accountCode },
						create: { code: accountCode, label: name, custom: true },
						update: {}
					});
					account = await tx.bankAccount.create({
						data: {
							bankId,
							branchId,
							number,
							name,
							accountCode,
							balanceCents,
							balanceDate,
							knownSince: statement.start,
							statementSince: statement.start
						}
					});
				} else {
					if (statement.start > account.balanceDate) {
						warnings.push(
							`${account.name} : aucune opération connue entre le ${formatDate(account.balanceDate)} et le ${formatDate(statement.start)}.`
						);
					}
					const latest = balanceDate >= account.balanceDate;
					await tx.bankAccount.update({
						where: { id: account.id },
						data: {
							...(latest && { balanceCents, balanceDate }),
							knownSince:
								statement.start < account.knownSince ? statement.start : account.knownSince,
							statementSince:
								!account.statementSince || statement.start < account.statementSince
									? statement.start
									: account.statementSince
						}
					});
				}
				const existing = await tx.bankTransaction.findMany({ where: { accountId: account.id } });
				const lines = newLines(statement.lines, existing);
				const locked = lines.filter((line) => isLocked(line.date, lockedUntil));
				if (locked.length) {
					throw new BusinessError(
						`${locked.length} opération(s) du relevé tombent dans une période verrouillée : ${lockMessage(lockedUntil)}`
					);
				}
				const history = existing.filter((line) => line.fitid.startsWith(historyPrefix));
				const sorter = await budgetSorter(tx);
				for (const line of lines) {
					// A statement going further back than the previous one covers part of the history
					const index = history.findIndex(
						(h) => h.amountCents === line.amountCents && dayGap(h.date, line.date) <= 4
					);
					if (index >= 0) {
						const [older] = history.splice(index, 1);
						await tx.bankTransaction.update({ where: { id: older!.id }, data: line });
						continue;
					}
					const { id } = await tx.bankTransaction.create({
						data: {
							...line,
							accountId: account.id,
							...sorter(line)
						}
					});
					added.push(id);
				}
				created += lines.length;
				skipped += statement.lines.length - lines.length;
			}
			return { created, skipped, warnings, added };
		},
		{ timeout: 60000 }
	);
	return { ...result, ...(await linkCashMoves(added)) };
}

/** Deposits and withdrawals written by hand meet the lines that have just been imported */
async function linkCashMoves(added: number[]) {
	let cashLinked = 0;
	const cashNotes: string[] = [];
	const cashLines = async () =>
		(await cashTransferSuggestions()).filter((line) => added.includes(line.id));
	// The statement is saved by now: whatever happens here must not read as a failed import
	try {
		const [lines, moves, fresh] = await Promise.all([
			db().bankTransaction.findMany({
				where: {
					account: { accountCode: accounts.bank },
					matches: { none: {} },
					payments: { none: {} }
				}
			}),
			unlinkedCashMoves(),
			cashLines()
		]);
		const wanted = new Set(fresh.map((line) => line.id));
		for (const { line, move } of certainPairs(lines, moves)) {
			if (!wanted.has(line.id)) continue;
			try {
				const how = await db().$transaction((tx) => joinCashMove(tx, line, move));
				cashLinked++;
				if (how) cashNotes.push(how);
			} catch (error) {
				if (!(error instanceof BusinessError)) console.error(error);
			}
		}
		const waiting = (await cashLines()).filter((line) => line.moves.length).length;
		if (waiting) {
			cashNotes.push(
				`${waiting} opération(s) ressemblent à un mouvement de caisse saisi à la main : à rapprocher dans « Espèces et chèques » > « Versement ou retrait en banque ».`
			);
		}
	} catch (error) {
		console.error(error);
		cashNotes.push(
			'Les opérations sont importées, mais les espèces saisies à la main n’ont pas pu être rapprochées : voyez « Espèces et chèques » > « Versement ou retrait en banque ».'
		);
	}
	return { cashLinked, cashNotes };
}

type BankSide = { id: number; date: string; label: string; amountCents: number };
type HandSide = Awaited<ReturnType<typeof unlinkedCashMoves>>[number];

/** Whether the cash of that day may still change: no closed or locked period, no count made since */
async function cashStillOpen(tx: Tx, date: string) {
	const [{ lockedUntil }, closed, count] = await Promise.all([
		tx.organization.findUniqueOrThrow({ where: { id: 1 }, select: { lockedUntil: true } }),
		tx.fiscalYear.count({
			where: { closed: true, startDate: { lte: date }, endDate: { gte: date } }
		}),
		countSince(date, tx)
	]);
	return !closed && !isLocked(date, lockedUntil) && !count;
}

/**
 * Links the two. When the amounts differ, the bank is right: the entry made by hand is corrected on
 * its own day, when the cash left the box. Once a count, a lock or a closing has settled the cash of
 * that day, the entry stays and the difference is booked on the bank side. Returns what to tell.
 */
async function joinCashMove(tx: Tx, line: BankSide, offered: HandSide, replaceBooking = false) {
	const move = (await unlinkedCashMoves(tx)).find((m) => m.operationId === offered.operationId);
	if (!move || move.amountCents !== offered.amountCents) {
		throw new BusinessError('Ce mouvement a changé entre-temps : recommencez.');
	}
	const keys = [`operation:${move.operationId}`];
	const gap = line.amountCents - move.amountCents;
	if (!gap) {
		await reconcileIn(tx, line.id, keys, replaceBooking);
		return null;
	}
	const amounts = `« ${move.label} » du ${formatDate(move.date)}, ${formatEuros(Math.abs(move.amountCents))} saisis, ${formatEuros(Math.abs(line.amountCents))} au relevé`;
	const correct = await cashStillOpen(tx, move.date);
	// Left as it is, the entry differs from the line: `reconcileIn` books that difference
	if (correct) await correctAmount(tx, move.operationId, Math.abs(line.amountCents));
	await reconcileIn(tx, line.id, keys, replaceBooking, false, false, cashPairGapCents);
	const note = correct
		? `Montant corrigé d’après le relevé : ${amounts}.`
		: `Écart comptabilisé à part (${gap > 0 ? '758' : '658'}), car la caisse de ce jour a été comptée, verrouillée ou clôturée : ${amounts}.`;
	await recordActivity(tx, {
		action: 'BANK_CASH_AMOUNT',
		entityType: 'BANK',
		entityId: line.id,
		detail: note
	});
	return note;
}

export async function importCsvLines(
	accountId: number,
	lines: StatementLine[],
	closing: { balanceCents: number } | null
) {
	const account = await db().bankAccount.findUniqueOrThrow({ where: { id: accountId } });
	const dates = lines.map((line) => line.date).sort();
	const lastDate = dates.at(-1)!;
	return importStatements([
		{
			bankId: account.bankId,
			branchId: account.branchId,
			number: account.number,
			savings: false,
			start: dates[0]!,
			balanceCents: closing?.balanceCents ?? account.balanceCents,
			balanceDate: closing ? lastDate : account.balanceDate,
			lines
		}
	]);
}

export async function overview() {
	const list = await db().bankAccount.findMany({
		include: { transactions: { select: { date: true, amountCents: true } } },
		orderBy: { accountCode: 'asc' }
	});
	const history = sumHistories(
		list.map((a) => balanceHistory(a.balanceCents, a.balanceDate, a.transactions, a.knownSince))
	);
	return {
		accounts: list.map(({ transactions, ...account }) => ({
			...account,
			count: transactions.length
		})),
		history
	};
}

/** The total of the accounts from the first operation known, for comparing years */
export async function longHistory() {
	const [{ history }, operations, internal] = await Promise.all([
		overview(),
		db().bankTransaction.findMany({
			select: { date: true, amountCents: true, budgetLineId: true }
		}),
		db().account.findMany({
			where: { code: { startsWith: '58' }, budgetLineId: { not: null } },
			select: { budgetLineId: true }
		})
	]);
	// Lines sorted under an internal transfer account move money from one pocket to the other
	const own = new Set(internal.map((account) => account.budgetLineId));
	const first = operations.reduce(
		(min, line) => (min && min < line.date ? min : line.date),
		history[0]?.date ?? ''
	);
	// Accounts taken over late: restart from a year end, once transfers under way have landed
	const late = history[0] && first < history[0].date;
	const anchor = late ? `${history[0]!.date.slice(0, 4)}-12-31` : undefined;
	const points = extendHistory(
		history,
		operations.filter((line) => !own.has(line.budgetLineId)),
		first,
		anchor
	);
	const end = anchor && history.find((point) => point.date >= anchor)?.date;
	return { points, completeSince: late ? (end ?? history.at(-1)!.date) : null };
}

export async function renameAccount(id: number, name: string) {
	const account = await db().bankAccount.update({ where: { id }, data: { name } });
	await db().account.updateMany({
		where: { code: account.accountCode, custom: true },
		data: { label: name }
	});
}

const open = { posted: false, ignored: false, archived: false, matches: { none: {} } } as const;

export const countOpen = () => db().bankTransaction.count({ where: open });

const states = {
	'a-traiter': open,
	rapprochee: { matches: { some: {} } },
	classee: { posted: true },
	ignoree: { ignored: true },
	historique: { archived: true, posted: false, matches: { none: {} } }
} as const;

export async function listTransactions(
	filter: { accountId?: number; state?: LineState; search?: string; year?: number } = {}
) {
	const { year } = filter;
	const lines = await db().bankTransaction.findMany({
		where: {
			accountId: filter.accountId,
			date: year ? { gte: `${year}-01-01`, lte: `${year}-12-31` } : undefined,
			...(filter.state && states[filter.state])
		},
		include: { account: true, matches: true, budgetLine: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	// Filtered here: the database does not ignore accents
	const { search } = filter;
	return search ? lines.filter((line) => matchesSearch(line.label, search)) : lines;
}

export async function bankYears() {
	const { _min, _max } = await db().bankTransaction.aggregate({
		_min: { date: true },
		_max: { date: true }
	});
	if (!_min.date || !_max.date) return [];
	const first = Number(_min.date.slice(0, 4));
	const last = Number(_max.date.slice(0, 4));
	return Array.from({ length: last - first + 1 }, (_, i) => last - i);
}

export const getTransaction = (id: number) =>
	db().bankTransaction.findUnique({
		where: { id },
		include: {
			account: true,
			agreement: true,
			matches: {
				include: {
					purchase: { include: { contact: true } },
					salesDocument: { include: { contact: true } },
					groupedWith: true
				}
			},
			groupedMatches: { include: { transaction: true }, orderBy: { transactionId: 'asc' } },
			payments: { include: { document: { include: { contact: true } } }, orderBy: { date: 'asc' } }
		}
	});

/** Invoices and manual movements that no bank line has been linked to yet */
export const candidates = () => db().$transaction(candidatesIn);

async function candidatesIn(tx: Tx): Promise<Candidate[]> {
	const [purchases, sales, quotes, operations, matched] = await Promise.all([
		tx.purchase.findMany({
			where: { cancelledAt: null },
			include: { contact: { include: { aliases: true } }, invoicePayments: true, bankMatches: true }
		}),
		tx.salesDocument.findMany({
			where: {
				kind: 'INVOICE',
				status: { in: ['ISSUED', 'PAID'] },
				externalSystem: ''
			},
			include: { contact: { include: { aliases: true } }, invoicePayments: true, bankMatches: true }
		}),
		tx.salesDocument.findMany({
			where: {
				kind: 'QUOTE',
				status: { in: ['ISSUED', 'ACCEPTED'] },
				invoicePayments: { some: {} }
			},
			include: { contact: { include: { aliases: true } }, invoicePayments: true, bankMatches: true }
		}),
		tx.journalEntry.findMany({
			where: {
				sourceType: 'OPERATION',
				journal: { in: ['BQ', 'CA'] },
				reversesId: null,
				reversedBy: null
			},
			include: { lines: true }
		}),
		tx.bankMatch.findMany({ where: { operationId: { not: null } } })
	]);
	const taken = new Set(matched.map((m) => m.operationId));
	// A document stays on offer while bank lines have not covered what the bank must receive or pay
	const share = (
		totalCents: number,
		payments: {
			amountCents: number;
			method: string;
			date: string;
			id: number;
			inHand?: boolean;
			depositOperationId?: number | null;
		}[],
		matches: { amountCents: number }[]
	) => ({
		...bankShare({ totalCents, payments, matches }),
		last: lastPayment(payments)?.date
	});
	return [
		...purchases.flatMap((p) => {
			const held = share(p.amountCents, p.invoicePayments, p.bankMatches);
			if (!held.bankableCents) return [];
			return [
				{
					key: `purchase:${p.id}`,
					name: `${p.contact?.name ?? p.claimantName} ${p.label}`,
					amountCents: -held.bankableCents,
					date: held.last ?? p.invoiceDate,
					paid: !held.unpaidCents,
					settledCents: -held.settledCents,
					issued: p.invoiceDate,
					dueDate: p.dueDate,
					refs: p.supplierRef ? [p.supplierRef] : [],
					aliases: p.contact?.aliases.map((a) => a.pattern)
				}
			];
		}),
		...sales.flatMap((s) => {
			const held = share(s.totalCents, s.invoicePayments, s.bankMatches);
			if (!held.bankableCents) return [];
			return [
				{
					key: `sale:${s.id}`,
					name: `${s.contact.name} ${s.number}`,
					amountCents: held.bankableCents,
					date: held.last ?? s.issueDate,
					paid: !held.unpaidCents,
					settledCents: held.settledCents,
					issued: s.issueDate,
					dueDate: s.dueDate,
					refs: s.number ? [s.number] : [],
					aliases: s.contact.aliases.map((a) => a.pattern)
				}
			];
		}),
		...quotes.flatMap((q) => {
			const deposited = q.invoicePayments.reduce((sum, payment) => sum + payment.amountCents, 0);
			const held = share(deposited, q.invoicePayments, q.bankMatches);
			if (!held.bankableCents) return [];
			return [
				{
					key: `sale:${q.id}`,
					name: `${q.contact.name} acompte ${q.number}`,
					amountCents: held.bankableCents,
					date: held.last ?? q.issueDate,
					paid: true,
					settledCents: held.settledCents,
					issued: q.issueDate,
					refs: q.number ? [q.number] : [],
					aliases: q.contact.aliases.map((a) => a.pattern)
				}
			];
		}),
		...operations.flatMap((entry) => {
			const bank = entry.lines.find((line) => line.accountCode === accounts.bank);
			if (!bank || taken.has(entry.sourceId)) return [];
			return [
				{
					key: `operation:${entry.sourceId}`,
					name: entry.label,
					amountCents: bank.debitCents - bank.creditCents,
					date: entry.date,
					paid: true
				}
			];
		})
	];
}

interface Settled {
	id: number;
	totalCents: number;
	reference: string;
	name: string;
	refs: string[];
}

/** Bank lines around a document: those linked, those close to what remains, or a search */
async function operationsAround(kind: 'purchase' | 'sale', doc: Settled, search: string) {
	// Expenses leave the account (negative lines), sales come in
	const sign = kind === 'purchase' ? -1 : 1;
	const byDocument = kind === 'purchase' ? { purchaseId: doc.id } : { salesDocumentId: doc.id };
	const linkedMatches = await db().bankMatch.findMany({
		where: byDocument,
		include: { transaction: true },
		orderBy: { id: 'asc' }
	});
	const held = bankShare({
		totalCents: doc.totalCents,
		payments: await db().invoicePayment.findMany({ where: byDocument }),
		matches: linkedMatches
	});
	const left = held.bankableCents;
	const linked = linkedMatches.map((m) => m.transaction);
	if (!left) return { linked, left, open: [], booked: [], choices: [] };
	const reference = doc.reference;
	const all = await db().bankTransaction.findMany({
		where: {
			amountCents: sign < 0 ? { lt: 0 } : { gt: 0 },
			ignored: false,
			matches: { none: {} },
			account: { accountCode: accounts.bank }
		}
	});
	const expense = { name: doc.name, refs: doc.refs, date: reference };
	const close = rankLines(
		expense,
		all.filter((line) => Math.abs(line.amountCents - sign * left) <= gapToleranceCents)
	);
	const digits = search.trim().replace(',', '.');
	const wanted = all
		.filter(
			(line) =>
				matchesSearch(line.label, search) ||
				(digits !== '' && (Math.abs(line.amountCents) / 100).toFixed(2).includes(digits))
		)
		.sort((a, b) => dayGap(a.date, reference) - dayGap(b.date, reference));
	const shown = search.trim() ? wanted : rankLines(expense, all);
	return {
		linked,
		left,
		open: close
			.filter((line) => !line.posted && (!line.archived || dayGap(line.date, reference) <= 90))
			.slice(0, 8),
		booked: close.filter((line) => line.posted && dayGap(line.date, reference) <= 45),
		choices: shown.slice(0, 30).map((line) => ({
			...line,
			difference: Math.abs(line.amountCents) - left
		}))
	};
}

/** The bank side of an expense */
export const operationsFor = (
	purchase: {
		id: number;
		amountCents: number;
		invoiceDate: string;
		paymentDate: string | null;
		supplierRef?: string;
		claimantName?: string;
		contact?: { name: string } | null;
	},
	search = ''
) =>
	operationsAround(
		'purchase',
		{
			id: purchase.id,
			totalCents: purchase.amountCents,
			reference: purchase.paymentDate ?? purchase.invoiceDate,
			name: purchase.contact?.name ?? purchase.claimantName ?? '',
			refs: purchase.supplierRef ? [purchase.supplierRef] : []
		},
		search
	);

/** The bank side of an issued sales invoice */
export const operationsForSale = (
	sale: {
		id: number;
		totalCents: number;
		issueDate: string;
		number: string;
		contact: { name: string };
	},
	search = ''
) =>
	operationsAround(
		'sale',
		{
			id: sale.id,
			totalCents: sale.totalCents,
			reference: sale.issueDate,
			name: sale.contact.name,
			refs: sale.number ? [sale.number] : []
		},
		search
	);

type Sorting = Awaited<ReturnType<typeof budgetSorter>>;

/**
 * The most specific rule decides: the line it imposes, else the one of its nature. A booked
 * operation uses its own nature. A choice made by hand is kept.
 */
async function sortByNature(tx: Tx, id: number, accountCode: string) {
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id } });
	if (line.budgetSource === 'MANUAL' || (line.budgetLineId && line.budgetSource !== 'NATURE')) {
		return;
	}
	const sorter: Sorting = await budgetSorter(tx);
	const data = sorter(line, accountCode);
	if (data.budgetLineId) await tx.bankTransaction.update({ where: { id }, data });
}

async function untouched(tx: Tx, id: number, history = false) {
	const line = await tx.bankTransaction.findUniqueOrThrow({
		where: { id },
		include: { account: true, matches: true }
	});
	if (line.posted || line.ignored || (line.archived && !history) || line.matches.length) {
		throw new BusinessError('Cette opération est déjà traitée.');
	}
	return line;
}

/** The nature of what an operation is matched with */
async function matchedAccount(tx: Tx, type: string, id: number) {
	if (type === 'purchase') {
		const found = await tx.purchase.findUniqueOrThrow({
			where: { id },
			include: { category: true }
		});
		return found.category.accountCode;
	}
	if (type === 'sale') {
		const found = await tx.salesDocument.findUniqueOrThrow({
			where: { id },
			include: { category: true }
		});
		return found.category?.accountCode ?? '706';
	}
	const entry = await tx.journalEntry.findFirst({
		where: { sourceType: 'OPERATION', sourceId: id, reversesId: null, reversedBy: null },
		include: { lines: true }
	});
	return entry?.lines.find((line) => line.accountCode !== accounts.bank)?.accountCode ?? '';
}

// Own bank accounts, loans: the other half of such a booking lives elsewhere
const keptBookings = ['51', '53', '58', '16'];

/** Only an ordinary expense or income booking is replaced by an invoice */
export async function assertReplaceable(tx: Tx, id: number) {
	const entry = await tx.journalEntry.findFirst({
		where: { sourceType: 'BANK', sourceId: id, reversesId: null, reversedBy: null },
		include: { lines: true }
	});
	const touched = entry?.lines.some(
		(l) => l.accountCode !== accounts.bank && keptBookings.some((p) => l.accountCode.startsWith(p))
	);
	if (touched) {
		throw new BusinessError(
			'Cette opération est un virement entre comptes ou un mouvement d’emprunt : annulez son classement depuis la Banque si c’est une erreur, puis recommencez.'
		);
	}
}

/** A line already booked without invoice can be reconciled instead: its booking is cancelled */
async function reconcileIn(
	tx: Tx,
	id: number,
	keys: string[],
	replaceBooking = false,
	partial = false,
	learn = false,
	allowedGap = gapToleranceCents
) {
	if (replaceBooking) {
		const current = await tx.bankTransaction.findUniqueOrThrow({
			where: { id },
			include: { matches: true }
		});
		if (current.posted && !current.ignored && !current.matches.length) {
			await assertReplaceable(tx, id);
			await undoIn(tx, id);
		}
	}
	// Imported history books nothing, but it can still prove that an expense was paid
	const line = await untouched(
		tx,
		id,
		keys.every((key) => !key.startsWith('operation:'))
	);
	if (line.account.accountCode !== accounts.bank) {
		throw new BusinessError(
			'Les règlements de factures se rapprochent uniquement sur le compte courant principal.'
		);
	}
	const available = new Map((await candidatesIn(tx)).map((c) => [c.key, c]));
	const chosen = [...new Set(keys)].map((key) => available.get(key));
	if (!chosen.length || chosen.some((c) => !c)) {
		throw new BusinessError('Choisissez des éléments à rapprocher encore disponibles.');
	}
	const wanted = chosen as Candidate[];
	const total = wanted.reduce((sum, c) => sum + c.amountCents, 0);
	// A line smaller than the one invoice chosen pays a part of it: the rest stays to be paid
	const only = wanted.length === 1 ? wanted[0]! : undefined;
	const isPartial =
		partial &&
		only !== undefined &&
		!only.key.startsWith('operation:') &&
		Math.sign(line.amountCents) === Math.sign(only.amountCents) &&
		Math.abs(line.amountCents) < Math.abs(only.amountCents) - gapToleranceCents;
	const gap = isPartial ? 0 : line.amountCents - total;
	if (Math.abs(gap) > allowedGap) {
		throw new BusinessError(
			'Le total des éléments choisis ne correspond pas au montant de l’opération.'
		);
	}
	if (learn && only && !isTied(line, only)) await learnAlias(tx, line.label, only.key);
	let paidNow = false;
	for (const candidate of wanted) {
		const [type, raw] = candidate.key.split(':');
		const target = Number(raw);
		const share = isPartial ? line.amountCents : candidate.amountCents;
		// What the bank line carries of the document, in the sign of the document
		const covered = type === 'purchase' ? -share : share;
		const alreadyPaid = Math.min(Math.abs(covered), Math.abs(candidate.settledCents ?? 0));
		const toPay = covered - Math.sign(covered) * alreadyPaid;
		await sortByNature(tx, id, await matchedAccount(tx, type!, target));
		const match = await tx.bankMatch.create({
			data: {
				transactionId: id,
				paidByMatch: toPay !== 0,
				amountCents: type === 'operation' ? 0 : covered,
				...(type === 'purchase' && { purchaseId: target }),
				...(type === 'sale' && { salesDocumentId: target }),
				...(type === 'operation' && { operationId: target })
			}
		});
		if (toPay === 0) continue;
		paidNow = true;
		const payment = {
			paymentDate: line.date,
			paymentMethod: guessMethod(line.label),
			amountCents: toPay
		};
		if (type === 'purchase') await payPurchaseIn(tx, target, payment, match.id);
		if (type === 'sale') await payInvoiceIn(tx, target, payment, match.id);
	}
	// Imported history and invoices already paid book nothing: their cents stay where they were
	if (gap && paidNow && !line.archived) await bookGap(tx, line, gap);
}

/** The bank moved a few cents more or less than the invoices: the difference is booked apart */
export async function bookGap(
	tx: Tx,
	line: { id: number; date: string; label: string },
	gap: number
) {
	const bank = { accountCode: accounts.bank };
	const amount = Math.abs(gap);
	const lines =
		gap > 0
			? transfer(bank, { accountCode: accounts.gapIncome }, amount)
			: transfer({ accountCode: accounts.gapExpense }, bank, amount);
	await post(
		tx,
		{
			journal: 'BQ',
			date: line.date,
			label: `Écart de règlement : ${line.label}`,
			pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
			pieceDate: line.date,
			lines
		},
		source(line.id)
	);
	await tx.bankTransaction.update({ where: { id: line.id }, data: { posted: true } });
}

/** A manual choice teaches the wording that this supplier's operations carry */
async function learnAlias(tx: Tx, label: string, key: string) {
	const pattern = aliasOf(label);
	const [type, raw] = key.split(':');
	if (!pattern || (type !== 'purchase' && type !== 'sale')) return;
	const found =
		type === 'purchase'
			? await tx.purchase.findUnique({ where: { id: Number(raw) }, select: { contactId: true } })
			: await tx.salesDocument.findUnique({
					where: { id: Number(raw) },
					select: { contactId: true }
				});
	if (!found?.contactId) return;
	await tx.supplierAlias.upsert({
		where: { contactId_pattern: { contactId: found.contactId, pattern } },
		update: {},
		create: { contactId: found.contactId, pattern }
	});
}

export const reconcile = (
	id: number,
	keys: string[],
	replaceBooking = false,
	partial = false,
	learn = false
) =>
	db().$transaction(async (tx) => {
		if (await joinedAsCash(tx, id, keys, replaceBooking)) return;
		await reconcileIn(tx, id, keys, replaceBooking, partial, learn);
	});

/** A movement of cash chosen alone: its amount follows the bank, whatever the page it is chosen from */
async function joinedAsCash(tx: Tx, id: number, keys: string[], replaceBooking = false) {
	const [key, ...others] = new Set(keys);
	if (!key?.startsWith('operation:') || others.length) return false;
	const move = (await unlinkedCashMoves(tx)).find((m) => key === `operation:${m.operationId}`);
	if (!move) return false;
	const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id } });
	if (
		Math.sign(line.amountCents) !== Math.sign(move.amountCents) ||
		Math.abs(line.amountCents - move.amountCents) > cashPairGapCents
	) {
		return false;
	}
	await joinCashMove(tx, line, move, replaceBooking);
	return true;
}

export async function obvious(minScore?: number) {
	const [lines, available] = await Promise.all([
		db().bankTransaction.findMany({
			where: { ...open, account: { accountCode: accounts.bank } }
		}),
		candidates()
	]);
	return obviousMatches(lines, available, minScore);
}

export async function reconcileObvious(minScore?: number) {
	const matches = await obvious(minScore);
	await db().$transaction(
		async (tx) => {
			for (const { lineId, key } of matches) {
				if (!(await joinedAsCash(tx, lineId, [key]))) await reconcileIn(tx, lineId, [key]);
			}
		},
		{ timeout: 60000 }
	);
	return matches.length;
}

export interface Allocation {
	accountCode: string;
	amountCents: number;
}

/** Books a line that no invoice explains; amounts are positive shares of the line */
async function classifyIn(tx: Tx, id: number, allocations: Allocation[], history = false) {
	const line = await untouched(tx, id, history);
	const total = Math.abs(line.amountCents);
	if (
		!allocations.length ||
		allocations.some((a) => a.amountCents <= 0) ||
		allocations.reduce((sum, a) => sum + a.amountCents, 0) !== total
	) {
		throw new BusinessError('La répartition doit être égale au montant de l’opération.');
	}
	for (const { accountCode } of allocations) {
		const known = await tx.account.findUnique({ where: { code: accountCode } });
		if (!known) throw new BusinessError(`Le compte ${accountCode} n’existe pas.`);
		if (accountCode === line.account.accountCode) {
			throw new BusinessError('Choisissez un autre compte que celui de la banque.');
		}
	}
	const incoming = line.amountCents > 0;
	const lines = allocations.flatMap(({ accountCode, amountCents }) => {
		const bank = { accountCode: line.account.accountCode };
		const other = { accountCode };
		return transfer(incoming ? bank : other, incoming ? other : bank, amountCents);
	});
	await post(
		tx,
		{
			journal: 'BQ',
			date: line.date,
			label: line.label,
			pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
			pieceDate: line.date,
			lines
		},
		source(id)
	);
	await tx.bankTransaction.update({ where: { id }, data: { posted: true } });
	// The largest share tells what the operation is
	const [main] = [...allocations].sort((a, b) => b.amountCents - a.amountCents);
	await sortByNature(tx, id, main!.accountCode);
}

export async function classify(id: number, allocations: Allocation[], separate = false) {
	const cash = allocations
		.filter((a) => a.accountCode === accounts.cash)
		.reduce((sum, a) => sum + a.amountCents, 0);
	if (cash && !separate) {
		const line = await db().bankTransaction.findUniqueOrThrow({ where: { id } });
		const share = { date: line.date, amountCents: Math.sign(line.amountCents) * cash };
		if ((await unlinkedCashMoves()).some((move) => isNearMove(share, move))) {
			throw new BusinessError(alreadyByHand, 'separate');
		}
	}
	await db().$transaction((tx) => classifyIn(tx, id, allocations));
}

/** Books a line of the imported history: the books of the year start with the opening balances, so it must reach them */
export const classifyHistory = (id: number, allocations: Allocation[]) =>
	db().$transaction((tx) => classifyIn(tx, id, allocations, true));

/** Identified history lines that fall in an open fiscal year and are not in the books yet */
async function bookableHistory() {
	const years = await db().fiscalYear.findMany({ where: { closed: false } });
	const lines = await db().bankTransaction.findMany({
		where: { archived: true, cashTransfer: true, posted: false },
		include: { account: true },
		orderBy: [{ date: 'asc' }, { id: 'asc' }]
	});
	const moves = await unlinkedCashMoves();
	const inside = lines.filter((line) =>
		years.some((y) => line.date >= y.startDate && line.date <= y.endDate)
	);
	const [doubled, bookable] = [true, false].map((wanted) =>
		inside.filter((line) => moves.some((move) => isNearMove(line, move)) === wanted)
	);
	return { bookable: bookable!, doubled: doubled! };
}

export const countBookableHistory = async () => (await bookableHistory()).bookable.length;

/** Left out, because a movement written by hand may be the same */
export const countDoubledHistory = async () => (await bookableHistory()).doubled.length;

/**
 * Books identified history lines of an open fiscal year as a transfer between the cash and the bank
 * account of the line: the opening balances are those of the start of the year, so the movements of
 * the year must reach both accounts.
 */
export async function bookHistoryCash() {
	const { bookable: lines } = await bookableHistory();
	await db().$transaction(
		async (tx) => {
			for (const line of lines) {
				const amount = Math.abs(line.amountCents);
				const cash = { accountCode: accounts.cash };
				const bank = { accountCode: line.account.accountCode };
				await post(
					tx,
					{
						journal: 'CA',
						date: line.date,
						label: line.label,
						pieceRef: `BQ-${String(line.id).padStart(5, '0')}`,
						pieceDate: line.date,
						lines:
							line.amountCents > 0 ? transfer(bank, cash, amount) : transfer(cash, bank, amount)
					},
					source(line.id)
				);
				await tx.bankTransaction.update({ where: { id: line.id }, data: { posted: true } });
			}
		},
		{ timeout: 120000 }
	);
	return lines.length;
}

/**
 * Books bank lines as a transfer between the bank and the cash: a credit is a deposit, a debit a
 * withdrawal. Without a choice, every line of the statement that reads like cash is taken, except
 * those already written by hand; those of the imported history are only marked, with no entry.
 * `separate`: the person said that the line is not the movement written by hand.
 */
export async function validateCashTransfers(ids?: number[], separate = false) {
	const suggestions = await cashTransferSuggestions(ids);
	const doubled = new Set(suggestions.filter((line) => line.moves.length).map((line) => line.id));
	if (!separate && ids?.some((id) => doubled.has(id))) throw new BusinessError(alreadyByHand);
	const wanted = ids ?? suggestions.map((line) => line.id).filter((id) => !doubled.has(id));
	await db().$transaction(
		async (tx) => {
			for (const id of wanted) {
				const line = await tx.bankTransaction.findUniqueOrThrow({ where: { id } });
				// Imported history books nothing: the line is only marked as a cash movement
				if (line.archived && !line.posted) {
					await tx.bankTransaction.update({ where: { id }, data: { cashTransfer: true } });
					continue;
				}
				await untouched(tx, id);
				await classifyIn(tx, id, [
					{ accountCode: accounts.cash, amountCents: Math.abs(line.amountCents) }
				]);
			}
		},
		{ timeout: 120000 }
	);
	return wanted.length;
}

/** The line of the statement and the movement written by hand are one: nothing more is booked */
export async function linkCashMove(id: number, operationId: number) {
	const line = (await cashTransferSuggestions([id])).find((l) => l.id === id);
	const move = line?.moves.find((m) => m.operationId === operationId);
	if (!line || !move) {
		throw new BusinessError('Cette opération et ce mouvement ne sont plus à rapprocher.');
	}
	return db().$transaction((tx) => joinCashMove(tx, line, move));
}

export async function ignore(id: number) {
	await db().$transaction(async (tx) => {
		await untouched(tx, id);
		await tx.bankTransaction.update({ where: { id }, data: { ignored: true } });
	});
}

/** The link undone, the movement goes back to what was typed, unless the cash has been settled since */
async function restoreCashAmount(tx: Tx, lineId: number, operationId: number) {
	const typed = await amountBeforeCorrection(tx, operationId);
	if (!typed) return;
	const open = await cashStillOpen(tx, typed.date);
	if (open) await restoreAmount(tx, operationId, typed.amountCents);
	await recordActivity(tx, {
		action: 'BANK_CASH_AMOUNT',
		entityType: 'BANK',
		entityId: lineId,
		detail: open
			? `Montant saisi rétabli : ${formatEuros(typed.amountCents)}`
			: `La saisie du ${formatDate(typed.date)} garde le montant du relevé (${formatEuros(typed.amountCents)} saisis) : la caisse a été comptée, verrouillée ou clôturée depuis`
	});
}

export async function undoIn(tx: Tx, id: number) {
	const line = await tx.bankTransaction.findUniqueOrThrow({
		where: { id },
		include: { matches: true }
	});
	// A remittance settled with others is undone with them, from the one that holds the payments
	const holder = line.matches.find((match) => match.groupedWithId)?.groupedWithId;
	if (holder) return undoIn(tx, holder);
	const grouped = await tx.bankMatch.deleteMany({ where: { groupedWithId: id } });
	if (grouped.count) {
		await recordActivity(tx, {
			action: 'BANK_UNGROUP',
			entityType: 'BANK',
			entityId: id,
			detail: `Rapprochement de ${grouped.count + 1} remises ensemble défait`
		});
	}
	for (const match of line.matches) {
		if (match.operationId) await restoreCashAmount(tx, id, match.operationId);
		// The payment made by the link is undone first: it points to the link
		const made = await tx.invoicePayment.findUnique({ where: { matchId: match.id } });
		if (made && match.purchaseId) await unpayPurchaseIn(tx, match.purchaseId, made.id);
		if (made && match.salesDocumentId) await unpayInvoiceIn(tx, match.salesDocumentId, made.id);
		await tx.bankMatch.delete({ where: { id: match.id } });
	}
	await tx.salesPayment.updateMany({
		where: { transactionId: id },
		data: { transactionId: null, linkSource: '' }
	});
	if (line.posted) await reverseSource(tx, source(id));
	await tx.bankTransaction.update({ where: { id }, data: { posted: false, ignored: false } });
}

export const undo = (id: number) => db().$transaction((tx) => undoIn(tx, id));

export const listRules = () =>
	db().bankRule.findMany({
		include: { category: true, budgetLine: true },
		orderBy: { pattern: 'asc' }
	});

export interface RuleInput {
	pattern: string;
	categoryId: number | null;
	accountCode: string;
	budgetLineId?: number | null;
	minCents?: number;
}

async function checkedRule({
	pattern,
	categoryId,
	accountCode,
	budgetLineId = null,
	minCents = 0
}: RuleInput) {
	if (pattern.replaceAll('*', '').trim().length < 3) {
		throw new BusinessError('Le texte recherché doit compter au moins 3 caractères.');
	}
	if (categoryId && accountCode) {
		throw new BusinessError('Choisissez une catégorie ou un compte, pas les deux.');
	}
	if (!categoryId && !accountCode && !budgetLineId) {
		throw new BusinessError('Choisissez un poste de budget, une catégorie ou un compte.');
	}
	if (accountCode && !(await db().account.findUnique({ where: { code: accountCode } }))) {
		throw new BusinessError(`Le compte ${accountCode} n’existe pas.`);
	}
	return { pattern: pattern.trim(), categoryId, accountCode, budgetLineId, minCents };
}

/** Creates a rule, replaces the one with the same text and minimum, or edits the given one */
export async function saveRule(input: RuleInput, id?: number) {
	const data = await checkedRule(input);
	const where = { pattern_minCents: { pattern: data.pattern, minCents: data.minCents } };
	if (!id) return db().bankRule.upsert({ where, create: data, update: data });
	const twin = await db().bankRule.findUnique({ where });
	if (twin && twin.id !== id) {
		throw new BusinessError('Une autre règle porte déjà sur ce texte et ce montant minimum.');
	}
	return db().bankRule.update({ where: { id }, data });
}

/** What saving the rule would do to the operations it recognises */
export async function previewRule(input: RuleInput, id?: number) {
	const data = await checkedRule(input);
	const [rules, lines, entries, budgetLines, accountsList, category, moves] = await Promise.all([
		listRules(),
		db().bankTransaction.findMany({
			include: { account: true, matches: true },
			orderBy: [{ date: 'desc' }, { id: 'desc' }]
		}),
		db().journalEntry.findMany({
			where: { sourceType: 'BANK', reversesId: null, reversedBy: null },
			include: { lines: true, fiscalYear: true }
		}),
		db().budgetLine.findMany(),
		db().account.findMany(),
		data.categoryId ? db().category.findUnique({ where: { id: data.categoryId } }) : null,
		unlinkedCashMoves()
	]);
	// A rule with the same text and minimum is the one being replaced
	const replaced = rules.find((r) =>
		id ? r.id === id : r.pattern === data.pattern && r.minCents === data.minCents
	);
	const natureLine = (code: string) =>
		accountsList.find((a) => a.code === code)?.budgetLineId ?? null;
	const before = rules.map((r) => ({
		pattern: r.pattern,
		minCents: r.minCents,
		budgetLineId: r.budgetLineId ?? natureLine(r.category?.accountCode ?? r.accountCode),
		code: r.category?.accountCode ?? r.accountCode,
		id: r.id
	}));
	const candidate = {
		pattern: data.pattern,
		minCents: data.minCents,
		budgetLineId: data.budgetLineId ?? natureLine(category?.accountCode ?? data.accountCode),
		code: category?.accountCode ?? data.accountCode,
		id: 0
	};
	const after = [...before.filter((r) => r.id !== replaced?.id), candidate];
	const winners = (line: (typeof lines)[number], list: typeof after) => ({
		budget: bestRule(
			line,
			list.filter((r) => r.budgetLineId)
		),
		booking: bestRule(
			line,
			list.filter((r) => r.code)
		)
	});
	const lineName = (lineId: number | null) =>
		budgetLines.find((l) => l.id === lineId)?.name ?? 'Sans poste';
	const accountName = (code: string) =>
		`${code} ${accountsList.find((a) => a.code === code)?.label ?? ''}`.trim();
	const booked = new Map(entries.map((e) => [e.sourceId, e]));
	const currentYear = lines[0]?.date.slice(0, 4) ?? '';

	const impacted = [];
	const shadowed = [];
	const orphaned = [];
	const byHand = [];
	let unchanged = 0;
	const every = [...before, candidate];
	for (const line of lines) {
		// Test each pattern once per line: there are thousands of operations
		const hits = new Set(every.filter((rule) => matchesPattern(line.label, rule.pattern)));
		if (!hits.size) continue;
		const old = winners(
			line,
			before.filter((rule) => hits.has(rule))
		);
		const next = winners(
			line,
			after.filter((rule) => hits.has(rule))
		);
		const matches = bestRule(line, [candidate]) !== undefined;
		const sorts = next.budget === candidate;
		const books = next.booking === candidate;
		const summary = {
			id: line.id,
			date: line.date,
			label: line.label,
			amountCents: line.amountCents,
			state: lineState(line)
		};
		if (!matches) {
			if (replaced && (old.budget?.id === replaced.id || old.booking?.id === replaced.id)) {
				orphaned.push(summary);
			}
			continue;
		}
		if (!sorts && !books) {
			const other = (candidate.budgetLineId ? next.budget : next.booking)!;
			shadowed.push({ ...summary, by: other.pattern });
			continue;
		}
		const budget =
			sorts && line.budgetLineId !== candidate.budgetLineId
				? { from: lineName(line.budgetLineId), to: lineName(candidate.budgetLineId) }
				: null;
		// Only a booked operation has an entry to correct; invoices keep their own account
		let nature = null;
		let closed = false;
		const entry = booked.get(line.id);
		if (books && line.posted && entry && candidate.code !== line.account.accountCode) {
			const current = entry.lines.filter((l) => l.accountCode !== line.account.accountCode);
			const wanted = allocationsFor(candidate.code, line);
			const codes = (list: { accountCode: string }[]) =>
				list
					.map((l) => l.accountCode)
					.sort()
					.join();
			if (codes(current) !== codes(wanted)) {
				closed = entry.fiscalYear.closed;
				nature = {
					from: current.map((l) => accountName(l.accountCode)).join(' + '),
					to: wanted.map((l) => accountName(l.accountCode)).join(' + '),
					code: candidate.code,
					previous: current.length === 1 ? current[0]!.accountCode : null
				};
			}
		}
		// Booking the line in cash would count again what was written by hand
		const doubled =
			candidate.code === accounts.cash && moves.some((move) => isNearMove(line, move));
		if (doubled && (nature || (books && summary.state === 'a-traiter'))) {
			byHand.push(summary);
			nature = null;
		}
		const toBook = books && !doubled && summary.state === 'a-traiter';
		if (!budget && (!nature || closed) && !toBook) {
			unchanged++;
			continue;
		}
		// A choice that the former rules do not explain was probably made by hand
		const manual = Boolean(
			(budget &&
				line.budgetLineId &&
				line.budgetSource !== 'RULE' &&
				old.budget?.budgetLineId !== line.budgetLineId) ||
			(budget && line.budgetSource === 'MANUAL') ||
			(nature && old.booking?.code !== nature.previous)
		);
		impacted.push({
			...summary,
			budget,
			nature: nature && !closed ? { from: nature.from, to: nature.to } : null,
			closed,
			toBook,
			manual,
			changes: Boolean(budget || (nature && !closed)),
			selected: line.date.startsWith(currentYear) && !manual
		});
	}
	return {
		impacted,
		shadowed,
		orphaned,
		byHand,
		unchanged,
		currentYear,
		replacedId: replaced?.id,
		budgetLineId: candidate.budgetLineId
	};
}

/** Saves the rule and changes the chosen operations only */
export async function applyRule(input: RuleInput, id: number | undefined, chosen: number[]) {
	const preview = await previewRule(input, id);
	const wanted = new Set(chosen);
	const targets = preview.impacted.filter((line) => line.changes && wanted.has(line.id));
	const rule = await saveRule(input, preview.replacedId);
	const code = rule.categoryId
		? (await db().category.findUniqueOrThrow({ where: { id: rule.categoryId } })).accountCode
		: rule.accountCode;
	let rebooked = 0;
	await db().$transaction(
		async (tx) => {
			for (const target of targets) {
				if (target.budget) {
					await tx.bankTransaction.update({
						where: { id: target.id },
						data: {
							budgetLineId: preview.budgetLineId,
							budgetSource: rule.budgetLineId ? 'RULE' : 'NATURE'
						}
					});
				}
				if (!target.nature) continue;
				// Entries are never rewritten: cancel, then book again
				await reverseSource(tx, source(target.id));
				const line = await tx.bankTransaction.update({
					where: { id: target.id },
					data: { posted: false }
				});
				await classifyIn(tx, line.id, allocationsFor(code, line));
				rebooked++;
			}
		},
		{ timeout: 120000 }
	);
	return { changed: targets.length, rebooked };
}

async function budgetSorter(tx: Tx) {
	const [rules, accountsList] = await Promise.all([
		tx.bankRule.findMany({ include: { category: true } }),
		tx.account.findMany({ where: { budgetLineId: { not: null } } })
	]);
	const byAccount = new Map(accountsList.map((a) => [a.code, a.budgetLineId]));
	const codeOf = (rule: (typeof rules)[number] | undefined) =>
		rule?.category?.accountCode ?? rule?.accountCode ?? '';
	const imposing = rules.filter((r) => r.budgetLineId);
	return (line: { label: string; amountCents: number }, booked?: string) => {
		const rule = bestRule(line, rules);
		if (rule?.budgetLineId) return { budgetLineId: rule.budgetLineId, budgetSource: 'RULE' };
		const nature = byAccount.get(booked ?? codeOf(rule));
		if (nature) return { budgetLineId: nature, budgetSource: 'NATURE' };
		const general = bestRule(line, imposing);
		return general ? { budgetLineId: general.budgetLineId, budgetSource: 'RULE' } : {};
	};
}

/** Sorts the operations that have no budget line yet */
export async function assignBudgetLines() {
	return db().$transaction(
		async (tx) => {
			const sorter = await budgetSorter(tx);
			let count = 0;
			for (const line of await tx.bankTransaction.findMany({ where: { budgetLineId: null } })) {
				const data = sorter(line);
				if (!data.budgetLineId) continue;
				await tx.bankTransaction.update({ where: { id: line.id }, data });
				count++;
			}
			return count;
		},
		{ timeout: 120000 }
	);
}

export const setBudgetLine = (id: number, budgetLineId: number | null) =>
	db().bankTransaction.update({ where: { id }, data: { budgetLineId, budgetSource: 'MANUAL' } });

export const deleteRule = (id: number) => db().bankRule.delete({ where: { id } });

/** The interest of a loan instalment is a charge, the capital is not */
export function allocationsFor(accountCode: string, line: { label: string; amountCents: number }) {
	const split = accountCode === accounts.loan ? loanSplit(line.label, line.amountCents) : null;
	if (!split) return [{ accountCode, amountCents: Math.abs(line.amountCents) }];
	return [
		{ accountCode, amountCents: split.capitalCents },
		{ accountCode: accounts.loanInterest, amountCents: split.interestCents }
	].filter((a) => a.amountCents);
}

/** The category or account to offer first for an operation: its rule, then what similar operations got */
export async function usualTargetsFor(lineId: number) {
	const line = await db().bankTransaction.findUnique({
		where: { id: lineId },
		include: { account: true }
	});
	if (!line) return [];
	const pattern = suggestPattern(line.label);
	const [rules, categories, similar] = await Promise.all([
		listRules(),
		db().category.findMany({ where: { active: true }, orderBy: { id: 'asc' } }),
		db().bankTransaction.findMany({
			where: { posted: true, ignored: false, accountId: line.accountId, id: { not: line.id } },
			select: { id: true, label: true, amountCents: true },
			orderBy: { date: 'desc' },
			take: 3000
		})
	]);
	const targetOf = (accountCode: string) => {
		const category = categories.find((c) => c.accountCode === accountCode);
		return category ? `category:${category.id}` : `account:${accountCode}`;
	};
	const rule = bestRule(
		line,
		rules.filter((r) => r.categoryId || r.accountCode)
	);
	const ruleTarget = rule
		? rule.categoryId
			? `category:${rule.categoryId}`
			: `account:${rule.accountCode}`
		: null;
	const ids = similar
		.filter((s) => Math.sign(s.amountCents) === Math.sign(line.amountCents))
		.filter((s) => matchesPattern(s.label, pattern))
		.slice(0, 60)
		.map((s) => s.id);
	const entries = ids.length
		? await db().journalEntry.findMany({
				where: { sourceType: 'BANK', sourceId: { in: ids }, reversesId: null, reversedBy: null },
				include: { lines: true }
			})
		: [];
	const past = entries.flatMap((entry) =>
		entry.lines
			.filter((l) => l.accountCode !== line.account.accountCode)
			.map((l) => targetOf(l.accountCode))
	);
	return usualTargets(ruleTarget, past);
}

/** Open lines a rule can book. Lines that may settle an invoice are left to reconciliation. */
export async function ruleProposals() {
	const [lines, rules, available, settling, moves] = await Promise.all([
		db().bankTransaction.findMany({ where: open, include: { account: true } }),
		listRules(),
		candidates(),
		settlingCreditIds(),
		unlinkedCashMoves()
	]);
	// Rules without a nature only sort operations into budget lines
	const booking = rules.filter((rule) => rule.categoryId || rule.accountCode);
	return lines.flatMap((line) => {
		const rule = bestRule(line, booking);
		if (!rule) return [];
		const settles =
			line.account.accountCode === accounts.bank &&
			(settling.has(line.id) ||
				available.some((c) => c.amountCents === line.amountCents && plausible(line, c)));
		const accountCode = rule.category?.accountCode ?? rule.accountCode;
		const byHand = accountCode === accounts.cash && moves.some((move) => isNearMove(line, move));
		if (settles || byHand || accountCode === line.account.accountCode) return [];
		const allocations = allocationsFor(accountCode, line);
		return [{ id: line.id, allocations, rule }];
	});
}

export async function applyRules() {
	const proposals = await ruleProposals();
	await db().$transaction(
		async (tx) => {
			for (const { id, allocations } of proposals) await classifyIn(tx, id, allocations);
		},
		{ timeout: 60000 }
	);
	return proposals.length;
}

export async function transferSuggestions() {
	const lines = await db().bankTransaction.findMany({
		where: { posted: false, ignored: false, archived: false, matches: { none: {} } },
		include: { account: { select: { name: true } } },
		orderBy: [{ date: 'asc' }, { id: 'asc' }]
	});
	return pairTransfers(lines);
}

export async function validateTransfers(pairs: { debitId: number; creditId: number }[]) {
	await db().$transaction(
		async (tx) => {
			for (const { debitId, creditId } of pairs) {
				const [debit, credit] = await Promise.all(
					[debitId, creditId].map((id) => tx.bankTransaction.findUniqueOrThrow({ where: { id } }))
				);
				if (debit!.amountCents !== -credit!.amountCents || debit!.accountId === credit!.accountId) {
					throw new BusinessError('Ces deux lignes ne forment pas un virement.');
				}
				for (const line of [debit!, credit!]) {
					await classifyIn(tx, line.id, [
						{ accountCode: accounts.internalTransfer, amountCents: Math.abs(line.amountCents) }
					]);
				}
			}
		},
		{ timeout: 120000 }
	);
	return pairs.length;
}
