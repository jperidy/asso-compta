import { accounts, transfer } from '#lib/domain/accounting';
import {
	balanceHistory,
	guessMethod,
	matchesPattern,
	matchesSearch,
	newLines,
	obviousMatches,
	sumHistories,
	type Candidate,
	dayGap,
	type LineState
} from '#lib/domain/bank';
import { formatDate } from '#lib/domain/dates';
import type { Statement } from '#lib/domain/ofx';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';
import { payPurchaseIn, unpayPurchaseIn } from './purchases';
import { payInvoiceIn, unpayInvoiceIn } from './sales';

const source = (id: number) => ({ type: 'BANK', id });

export const historyPrefix = 'history:';

// The most specific pattern wins
export const bestRule = <Rule extends { pattern: string }>(label: string, rules: Rule[]) =>
	[...rules]
		.sort((a, b) => b.pattern.length - a.pattern.length)
		.find((rule) => matchesPattern(label, rule.pattern));

async function ledgerAccount(tx: Tx, savings: boolean) {
	const used = new Set((await tx.bankAccount.findMany()).map((a) => a.accountCode));
	// The first current account is the one invoice payments are posted to
	if (!savings && !used.has(accounts.bank)) return accounts.bank;
	let index = 1;
	while (used.has(`5121${String(index).padStart(2, '0')}`)) index++;
	return `5121${String(index).padStart(2, '0')}`;
}

export function importStatements(statements: Statement[]) {
	return db().$transaction(
		async (tx) => {
			let created = 0;
			let skipped = 0;
			const warnings: string[] = [];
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
				const history = existing.filter((line) => line.fitid.startsWith(historyPrefix));
				const rules = await tx.bankRule.findMany({ where: { budgetLineId: { not: null } } });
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
					await tx.bankTransaction.create({
						data: {
							...line,
							accountId: account.id,
							budgetLineId: bestRule(line.label, rules)?.budgetLineId
						}
					});
				}
				created += lines.length;
				skipped += statement.lines.length - lines.length;
			}
			return { created, skipped, warnings };
		},
		{ timeout: 60000 }
	);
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
	filter: { accountId?: number; state?: LineState; search?: string } = {}
) {
	const lines = await db().bankTransaction.findMany({
		where: { accountId: filter.accountId, ...(filter.state && states[filter.state]) },
		include: { account: true, matches: true, budgetLine: true },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	// Filtered here: SQLite does not ignore accents
	const { search } = filter;
	return search ? lines.filter((line) => matchesSearch(line.label, search)) : lines;
}

export const getTransaction = (id: number) =>
	db().bankTransaction.findUnique({
		where: { id },
		include: {
			account: true,
			matches: {
				include: {
					purchase: { include: { contact: true } },
					salesDocument: { include: { contact: true } }
				}
			}
		}
	});

/** Invoices and manual movements that no bank line has been linked to yet */
export const candidates = () => db().$transaction(candidatesIn);

async function candidatesIn(tx: Tx): Promise<Candidate[]> {
	const [purchases, sales, operations, matched] = await Promise.all([
		tx.purchase.findMany({
			where: {
				cancelledAt: null,
				bankMatch: null,
				OR: [{ paymentMethod: null }, { paymentMethod: { not: 'CASH' } }]
			},
			include: { contact: true }
		}),
		tx.salesDocument.findMany({
			where: {
				kind: 'INVOICE',
				status: { in: ['ISSUED', 'PAID'] },
				bankMatch: null,
				OR: [{ paymentMethod: null }, { paymentMethod: { not: 'CASH' } }]
			},
			include: { contact: true }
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
	return [
		...purchases.map((p) => ({
			key: `purchase:${p.id}`,
			name: `${p.contact?.name ?? p.claimantName} ${p.label}`,
			amountCents: -p.amountCents,
			date: p.paymentDate ?? p.invoiceDate,
			paid: Boolean(p.paymentDate)
		})),
		...sales.map((s) => ({
			key: `sale:${s.id}`,
			name: `${s.contact.name} ${s.number}`,
			amountCents: s.totalCents,
			date: s.paymentDate ?? s.issueDate,
			paid: Boolean(s.paymentDate)
		})),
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

async function untouched(tx: Tx, id: number) {
	const line = await tx.bankTransaction.findUniqueOrThrow({
		where: { id },
		include: { account: true, matches: true }
	});
	if (line.posted || line.ignored || line.archived || line.matches.length) {
		throw new BusinessError('Cette opération est déjà traitée.');
	}
	return line;
}

async function reconcileIn(tx: Tx, id: number, keys: string[]) {
	const line = await untouched(tx, id);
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
	if (chosen.reduce((sum, c) => sum + c!.amountCents, 0) !== line.amountCents) {
		throw new BusinessError(
			'Le total des éléments choisis ne correspond pas au montant de l’opération.'
		);
	}
	const payment = { paymentDate: line.date, paymentMethod: guessMethod(line.label) };
	for (const { key, paid } of chosen as Candidate[]) {
		const [type, raw] = key.split(':');
		const target = Number(raw);
		if (type === 'purchase') {
			if (!paid) await payPurchaseIn(tx, target, payment);
		} else if (type === 'sale') {
			if (!paid) await payInvoiceIn(tx, target, payment);
		}
		await tx.bankMatch.create({
			data: {
				transactionId: id,
				paidByMatch: !paid,
				...(type === 'purchase' && { purchaseId: target }),
				...(type === 'sale' && { salesDocumentId: target }),
				...(type === 'operation' && { operationId: target })
			}
		});
	}
}

export const reconcile = (id: number, keys: string[]) =>
	db().$transaction((tx) => reconcileIn(tx, id, keys));

export async function obvious() {
	const [lines, available] = await Promise.all([
		db().bankTransaction.findMany({
			where: { ...open, account: { accountCode: accounts.bank } }
		}),
		candidates()
	]);
	return obviousMatches(lines, available);
}

export async function reconcileObvious() {
	const matches = await obvious();
	await db().$transaction(
		async (tx) => {
			for (const { lineId, key } of matches) await reconcileIn(tx, lineId, [key]);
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
async function classifyIn(tx: Tx, id: number, allocations: Allocation[]) {
	const line = await untouched(tx, id);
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
}

export const classify = (id: number, allocations: Allocation[]) =>
	db().$transaction((tx) => classifyIn(tx, id, allocations));

export async function ignore(id: number) {
	await db().$transaction(async (tx) => {
		await untouched(tx, id);
		await tx.bankTransaction.update({ where: { id }, data: { ignored: true } });
	});
}

export async function undo(id: number) {
	await db().$transaction(async (tx) => {
		const line = await tx.bankTransaction.findUniqueOrThrow({
			where: { id },
			include: { matches: true }
		});
		for (const match of line.matches) {
			await tx.bankMatch.delete({ where: { id: match.id } });
			if (!match.paidByMatch) continue;
			if (match.purchaseId) await unpayPurchaseIn(tx, match.purchaseId);
			if (match.salesDocumentId) await unpayInvoiceIn(tx, match.salesDocumentId);
		}
		if (line.posted) await reverseSource(tx, source(id));
		await tx.bankTransaction.update({ where: { id }, data: { posted: false, ignored: false } });
	});
}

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
}

export async function saveRule({ pattern, categoryId, accountCode, budgetLineId }: RuleInput) {
	if (pattern.trim().length < 3) {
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
	const data = { pattern: pattern.trim(), categoryId, accountCode, budgetLineId };
	await db().bankRule.upsert({ where: { pattern: data.pattern }, create: data, update: data });
}

/** Sorts the operations that have no budget line yet */
export async function assignBudgetLines() {
	const [lines, rules] = await Promise.all([
		db().bankTransaction.findMany({ where: { budgetLineId: null } }),
		db().bankRule.findMany({ where: { budgetLineId: { not: null } } })
	]);
	const found = lines.flatMap((line) => {
		const rule = bestRule(line.label, rules);
		return rule ? [{ id: line.id, budgetLineId: rule.budgetLineId }] : [];
	});
	await db().$transaction(
		found.map(({ id, budgetLineId }) =>
			db().bankTransaction.update({ where: { id }, data: { budgetLineId } })
		)
	);
	return found.length;
}

export const setBudgetLine = (id: number, budgetLineId: number | null) =>
	db().bankTransaction.update({ where: { id }, data: { budgetLineId } });

export const deleteRule = (id: number) => db().bankRule.delete({ where: { id } });

/** Open lines a rule can book. Lines that may settle an invoice are left to reconciliation. */
export async function ruleProposals() {
	const [lines, rules, available] = await Promise.all([
		db().bankTransaction.findMany({ where: open, include: { account: true } }),
		listRules(),
		candidates()
	]);
	// Rules without a nature only sort operations into budget lines
	const booking = rules.filter((rule) => rule.categoryId || rule.accountCode);
	return lines.flatMap((line) => {
		const rule = bestRule(line.label, booking);
		if (!rule) return [];
		const settles =
			line.account.accountCode === accounts.bank &&
			available.some((c) => c.amountCents === line.amountCents);
		const accountCode = rule.category?.accountCode ?? rule.accountCode;
		if (settles || accountCode === line.account.accountCode) return [];
		return [{ id: line.id, accountCode, amountCents: Math.abs(line.amountCents), rule }];
	});
}

export async function applyRules() {
	const proposals = await ruleProposals();
	await db().$transaction(
		async (tx) => {
			for (const { id, accountCode, amountCents } of proposals) {
				await classifyIn(tx, id, [{ accountCode, amountCents }]);
			}
		},
		{ timeout: 60000 }
	);
	return proposals.length;
}
