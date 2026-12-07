import { shareAfter } from '#lib/domain/cutoff';
import { expectedCents, isAdvance } from '#lib/domain/sales-import';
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
		document.lines
			.filter((line) => !isAdvance(line.accountCode))
			.map((line) => {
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

/** What was ordered during a calendar year, what of it is billed, and what is left to collect */
export async function orderedRevenue(year: number) {
	const yearEnd = `${year}-12-31`;
	const documents = await db().salesDocument.findMany({
		where: {
			kind: { in: ['ORDER', 'INVOICE', 'CREDIT_NOTE'] },
			status: { in: ['ISSUED', 'PAID'] },
			issueDate: { gte: `${year}-01-01`, lte: yearEnd }
		},
		include: {
			lines: true,
			payments: { select: { amountCents: true } },
			derived: { select: { kind: true, totalCents: true } }
		}
	});
	let orders = 0;
	let orderedCents = 0;
	let invoicedCents = 0;
	let remainingCents = 0;
	let nextYearCents = 0;
	for (const document of documents) {
		const signed = document.kind === 'CREDIT_NOTE' ? -document.totalCents : document.totalCents;
		if (document.kind !== 'ORDER') invoicedCents += signed;
		// Invoices of an outside tool are counted through their order
		if (document.externalSystem && document.kind !== 'ORDER') continue;
		let expected = signed;
		let received = document.status === 'PAID' ? signed : 0;
		if (document.kind === 'ORDER') {
			expected = expectedCents(
				document.totalCents,
				document.derived.map((d) => (d.kind === 'CREDIT_NOTE' ? -d.totalCents : d.totalCents))
			);
			received = document.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
		}
		orders++;
		orderedCents += expected;
		if (document.kind === 'CREDIT_NOTE') continue;
		remainingCents += Math.max(0, expected - received);
		for (const line of document.lines) {
			if (!line.serviceStart || !document.totalCents) continue;
			const net = (lineTotal(line) * expected) / document.totalCents;
			nextYearCents += Math.round(
				(net * shareAfter(line.serviceStart, line.serviceEnd, yearEnd)) / 10000
			);
		}
	}
	return {
		orders,
		orderedCents,
		invoicedCents,
		receivedCents: orderedCents - remainingCents,
		remainingCents,
		nextYearCents
	};
}
