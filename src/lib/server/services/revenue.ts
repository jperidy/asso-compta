import { shareAfter } from '#lib/domain/cutoff';
import { lineTotal } from '#lib/domain/sales';
import type { RevenueRow } from '#lib/domain/revenue';
import { db } from '../db';

/** Revenue follows the date of the invoice; a credit note counts for less */
export async function revenueRows(from?: string, to?: string): Promise<RevenueRow[]> {
	const documents = await db().salesDocument.findMany({
		where: {
			kind: { in: ['INVOICE', 'CREDIT_NOTE'] },
			status: { in: ['ISSUED', 'PAID'] },
			issueDate: { gte: from, lte: to }
		},
		include: { category: true, lines: true },
		orderBy: [{ issueDate: 'asc' }, { id: 'asc' }]
	});
	return documents.flatMap((document) =>
		document.lines.map((line) => {
			const gross = lineTotal(line);
			const net = Math.round((gross * (10000 - document.discountBasisPoints)) / 10000);
			return {
				date: document.issueDate,
				reference: document.externalRef ?? document.number ?? String(document.id),
				designation: line.designation,
				productType: line.productType || document.category.label,
				accountCode: line.accountCode || document.category.accountCode,
				amountCents: document.kind === 'CREDIT_NOTE' ? -net : net
			};
		})
	);
}

export async function receivedByMethod(from?: string, to?: string) {
	const rows = await db().salesPayment.groupBy({
		by: ['method'],
		where: { date: { gte: from, lte: to } },
		_sum: { amountCents: true },
		_count: true
	});
	return rows
		.map((row) => ({
			method: row.method,
			totalCents: row._sum.amountCents ?? 0,
			count: row._count
		}))
		.sort((a, b) => b.totalCents - a.totalCents);
}

/** What was ordered during a calendar year, what has come in for it, and what is left to collect */
export async function orderedRevenue(year: number) {
	const yearEnd = `${year}-12-31`;
	const documents = await db().salesDocument.findMany({
		where: {
			kind: { in: ['INVOICE', 'CREDIT_NOTE'] },
			status: { in: ['ISSUED', 'PAID'] },
			issueDate: { gte: `${year}-01-01`, lte: yearEnd }
		},
		include: { lines: true, payments: { select: { amountCents: true } } }
	});
	let orderedCents = 0;
	let receivedCents = 0;
	let nextYearCents = 0;
	let invoices = 0;
	for (const document of documents) {
		if (document.kind === 'CREDIT_NOTE') {
			orderedCents -= document.totalCents;
			continue;
		}
		invoices++;
		const received = document.externalSystem
			? document.payments.reduce((sum, payment) => sum + payment.amountCents, 0)
			: document.status === 'PAID'
				? document.totalCents
				: 0;
		orderedCents += document.totalCents;
		receivedCents += Math.min(received, document.totalCents);
		for (const line of document.lines) {
			if (!line.serviceStart) continue;
			const net = Math.round((lineTotal(line) * (10000 - document.discountBasisPoints)) / 10000);
			nextYearCents += Math.round(
				(net * shareAfter(line.serviceStart, line.serviceEnd, yearEnd)) / 10000
			);
		}
	}
	return {
		invoices,
		orderedCents,
		receivedCents,
		remainingCents: Math.max(0, orderedCents - receivedCents),
		nextYearCents
	};
}
