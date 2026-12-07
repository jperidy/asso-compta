import type { Line } from '#lib/domain/accounting';
import {
	cutoffProposals,
	totalsByAccount,
	type CutoffLine,
	type Proposal
} from '#lib/domain/cutoff';
import { addDays } from '#lib/domain/dates';
import { lineTotal } from '#lib/domain/sales';
import { isAdvance } from '#lib/domain/sales-import';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';

const prepaidAccount = '487';
const advanceAccount = '419';
const source = (yearId: number) => ({ type: 'CUTOFF', id: yearId });

async function linesOf(tx: Tx, start: string, end: string): Promise<CutoffLine[]> {
	const documents = await tx.salesDocument.findMany({
		where: {
			OR: [{ kind: 'INVOICE' }, { kind: 'CREDIT_NOTE', externalSystem: { not: '' } }],
			status: { in: ['ISSUED', 'PAID'] },
			issueDate: { gte: start, lte: end }
		},
		include: {
			category: true,
			contact: true,
			lines: { orderBy: { position: 'asc' } },
			source: {
				include: {
					payments: { select: { amountCents: true } },
					derived: { select: { kind: true, totalCents: true } }
				}
			}
		},
		orderBy: { id: 'asc' }
	});
	// An outside tool cancels and bills again: only what is left of each product counts
	const left = new Map<string, CutoffLine>();
	for (const document of documents) {
		const order = document.externalSystem ? document.source : null;
		const billed = order
			? order.derived.reduce(
					(sum, d) => sum + (d.kind === 'CREDIT_NOTE' ? -d.totalCents : d.totalCents),
					0
				)
			: document.totalCents;
		const received = order
			? order.payments.reduce((sum, payment) => sum + payment.amountCents, 0)
			: document.status === 'PAID'
				? document.totalCents
				: 0;
		const paidBasisPoints =
			billed > 0 ? Math.min(10000, Math.round((received / billed) * 10000)) : 0;
		const sign = document.kind === 'CREDIT_NOTE' ? -1 : 1;
		for (const line of document.lines) {
			if (isAdvance(line.accountCode)) continue;
			const accountCode = line.accountCode || document.category.accountCode;
			const netCents =
				sign * Math.round((lineTotal(line) * (10000 - document.discountBasisPoints)) / 10000);
			const key = order
				? [order.id, line.designation, accountCode, line.serviceStart, line.serviceEnd].join('|')
				: String(line.id);
			const known = left.get(key);
			if (known) {
				known.netCents += netCents;
				continue;
			}
			left.set(key, {
				documentId: document.id,
				lineId: line.id,
				reference: document.externalRef ?? document.number ?? String(document.id),
				customer: document.contact.name,
				designation: line.designation,
				productType: line.productType,
				accountCode,
				netCents,
				serviceStart: line.serviceStart,
				serviceEnd: line.serviceEnd,
				paidBasisPoints
			});
		}
	}
	return [...left.values()].filter((line) => line.netCents > 0);
}

export async function proposeCutoff(yearId: number) {
	return db().$transaction(async (tx) => {
		const year = await tx.fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
		const entries = await tx.journalEntry.count({
			where: { sourceType: 'CUTOFF', sourceId: yearId, reversesId: null, reversedBy: null }
		});
		const found = cutoffProposals(await linesOf(tx, year.startDate, year.endDate), year.endDate);
		return { year, posted: entries > 0, ...found };
	});
}

function entryLines(proposals: Proposal[], creditAccount: string): Line[] {
	const total = proposals.reduce((sum, proposal) => sum + proposal.amountCents, 0);
	return [
		...totalsByAccount(proposals).map(([accountCode, cents]) => ({
			accountCode,
			debitCents: cents,
			creditCents: 0
		})),
		{ accountCode: creditAccount, debitCents: 0, creditCents: total }
	];
}

export function postCutoff(yearId: number, keys: string[]) {
	return db().$transaction(async (tx) => {
		const year = await tx.fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
		if (year.closed) throw new BusinessError(`L’exercice ${year.label} est clôturé.`);
		const already = await tx.journalEntry.count({
			where: { sourceType: 'CUTOFF', sourceId: yearId, reversesId: null, reversedBy: null }
		});
		if (already)
			throw new BusinessError('Les régularisations de cet exercice sont déjà comptabilisées.');
		const found = cutoffProposals(await linesOf(tx, year.startDate, year.endDate), year.endDate);
		const chosen = new Set(keys);
		const groups = [
			{
				proposals: found.prepaid.filter((item) => chosen.has(item.key)),
				account: prepaidAccount,
				label: 'Produits constatés d’avance'
			},
			{
				proposals: found.vouchers.filter((item) => chosen.has(item.key)),
				account: advanceAccount,
				label: 'Bons cadeaux non utilisés'
			}
		].filter((group) => group.proposals.length);
		if (!groups.length) throw new BusinessError('Choisissez au moins une ligne à régulariser.');
		const known = await tx.account.findMany({
			where: { code: { in: [prepaidAccount, advanceAccount] } }
		});
		if (known.length !== 2)
			throw new BusinessError('Les comptes 487 et 419 doivent exister dans le plan comptable.');
		for (const group of groups) {
			const lines = entryLines(group.proposals, group.account);
			const reference = `REG-${year.label}`;
			await post(
				tx,
				{
					journal: 'OD',
					date: year.endDate,
					label: `${group.label} au ${year.endDate.split('-').reverse().join('/')}`,
					pieceRef: reference,
					pieceDate: year.endDate,
					lines
				},
				source(yearId)
			);
			await post(
				tx,
				{
					journal: 'OD',
					date: addDays(year.endDate, 1),
					label: `Extourne : ${group.label}`,
					pieceRef: reference,
					pieceDate: year.endDate,
					lines: lines.map((line) => ({
						...line,
						debitCents: line.creditCents,
						creditCents: line.debitCents
					}))
				},
				source(yearId)
			);
		}
		return groups.reduce((sum, group) => sum + group.proposals.length, 0);
	});
}

export const cancelCutoff = (yearId: number) =>
	db().$transaction(async (tx) => {
		await reverseSource(tx, source(yearId), ['OD']);
	});
