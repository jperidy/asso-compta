import { addDays, today } from '#lib/domain/dates';
import { expectedCents } from '#lib/domain/sales-import';
import { db } from '../db';
import { countOpen } from './bank';
import { reminders, settledCents } from '#lib/domain/agreements';
import { cashBook, cashControls } from './cash';
import { isAdmin } from '#lib/domain/permissions';
import { integrityReport } from './integrity';
import { upcomingOperations } from './inventory';

export async function dashboard(now = today(), user?: { access: string } | null) {
	const organization = await db().organization.findUnique({ where: { id: 1 } });
	const [toPay, toCollect, drafts, quotes, toReview, missingFiles] = await Promise.all([
		db().purchase.findMany({
			where: { paymentDate: null, cancelledAt: null },
			include: { contact: true, invoicePayments: true },
			orderBy: { dueDate: 'asc' }
		}),
		db().salesDocument.findMany({
			where: { kind: 'INVOICE', status: 'ISSUED', externalSystem: '' },
			include: { contact: true, invoicePayments: true },
			orderBy: { dueDate: 'asc' }
		}),
		db().salesDocument.findMany({ where: { status: 'DRAFT' }, include: { contact: true } }),
		db().salesDocument.findMany({
			where: { kind: 'QUOTE', status: { in: ['ISSUED', 'ACCEPTED'] } },
			include: { contact: true },
			orderBy: { dueDate: 'asc' }
		}),
		db().purchase.findMany({
			where: { needsReview: true, cancelledAt: null },
			include: { contact: true }
		}),
		db().purchase.findMany({
			where: {
				cancelledAt: null,
				attachments: { none: {} },
				invoiceDate: { gte: organization?.receiptsFrom ?? '' }
			},
			include: { contact: true }
		})
	]);
	const year = now.slice(0, 4);
	const period = { gte: `${year}-01-01`, lte: `${year}-12-31` };
	const [spent, billed] = await Promise.all([
		db().purchase.aggregate({
			where: { cancelledAt: null, invoiceDate: period },
			_sum: { amountCents: true }
		}),
		db().salesDocument.groupBy({
			by: ['kind'],
			where: {
				kind: { in: ['INVOICE', 'CREDIT_NOTE'] },
				status: { not: 'DRAFT' },
				issueDate: period
			},
			_sum: { totalCents: true }
		})
	]);
	const external = await db().salesDocument.findMany({
		where: { kind: 'ORDER', status: 'ISSUED' },
		include: {
			contact: true,
			payments: { select: { amountCents: true } },
			derived: { select: { kind: true, totalCents: true } }
		},
		orderBy: [{ issueDate: 'asc' }, { id: 'asc' }]
	});
	const externalOpen = external
		.map(({ payments, derived, ...sale }) => ({
			...sale,
			remainingCents:
				expectedCents(
					sale.totalCents,
					derived.map((d) => (d.kind === 'CREDIT_NOTE' ? -d.totalCents : d.totalCents))
				) - payments.reduce((sum, p) => sum + p.amountCents, 0)
		}))
		.filter((sale) => sale.remainingCents > 0);
	const bank = await db().bankAccount.findFirst({ orderBy: { balanceDate: 'asc' } });
	const cash = await cashBook();
	const agreements = await db().agreement.findMany({
		where: { cancelledAt: null },
		include: { instalments: true, transactions: { select: { amountCents: true } } }
	});
	return {
		agreementReminders: agreements
			.flatMap((agreement) =>
				reminders(agreement, settledCents(agreement.transactions), now).map((r) => ({
					id: agreement.id,
					title: agreement.title,
					...r
				}))
			)
			.sort((a, b) => a.date.localeCompare(b.date)),
		cashToJustify: cash.counts.filter((c) => c.needsNote),
		cashPending: cash.pending,
		cashLate: (await cashControls(now)).late,
		bankOpen: await countOpen(),
		operations: await upcomingOperations(now),
		bankStale: bank && bank.balanceDate < addDays(now, -31) ? bank.balanceDate : null,
		year,
		spentCents: spent._sum.amountCents ?? 0,
		// A credit note holds a positive total: it takes back what was billed
		billedCents: billed.reduce(
			(sum, row) => sum + (row.kind === 'CREDIT_NOTE' ? -1 : 1) * (row._sum.totalCents ?? 0),
			0
		),
		toPay,
		toCollect,
		externalOpen,
		drafts,
		quotes,
		toReview,
		missingFiles,
		integrityErrors: isAdmin(user) ? (await integrityReport()).errors : 0,
		soon: addDays(now, 7),
		today: now
	};
}
