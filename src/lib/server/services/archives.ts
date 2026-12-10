import { accounts } from '#lib/domain/accounting';
import { isArchiveKind, type ArchiveKind } from '#lib/domain/archives';
import { isIsoDate } from '#lib/domain/dates';
import { matchesText } from '#lib/domain/search';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

interface ArchiveRow {
	kind: ArchiveKind;
	sourceId: number;
	date: string;
	label: string;
	amountCents: number;
	account?: string;
	party?: string;
	category?: string;
	reference?: string;
	note?: string;
}

const chunk = 200;

async function candidates(tx: Tx, before: string): Promise<ArchiveRow[]> {
	const [transactions, purchases, documents, payments, entries] = await Promise.all([
		tx.bankTransaction.findMany({ where: { date: { lt: before } }, include: { account: true } }),
		tx.purchase.findMany({
			where: { invoiceDate: { lt: before } },
			include: { contact: true, category: true }
		}),
		tx.salesDocument.findMany({
			where: { kind: { not: 'QUOTE' }, status: { not: 'DRAFT' }, issueDate: { lt: before } },
			include: { contact: true, category: true }
		}),
		tx.salesPayment.findMany({ where: { date: { lt: before } } }),
		tx.journalEntry.findMany({
			where: {
				date: { lt: before },
				reversesId: null,
				reversedBy: null,
				lines: { some: { accountCode: accounts.cash } }
			},
			include: { lines: true }
		})
	]);
	return [
		...transactions.map((t): ArchiveRow => ({
			kind: 'BANK',
			sourceId: t.id,
			date: t.date,
			label: t.label,
			amountCents: t.amountCents,
			account: t.account.name,
			reference: t.reference
		})),
		...purchases.map((p): ArchiveRow => ({
			kind: 'EXPENSE',
			sourceId: p.id,
			date: p.invoiceDate,
			label: p.label,
			amountCents: -p.amountCents,
			party: p.contact?.name ?? p.claimantName,
			category: p.category.label,
			reference: [p.number, p.supplierRef].filter(Boolean).join(' · '),
			note: [
				p.paymentDate ? `Payée le ${p.paymentDate}` : 'Non payée',
				p.cancelledAt ? 'Annulée' : ''
			]
				.filter(Boolean)
				.join(' · ')
		})),
		...documents.map((d): ArchiveRow => ({
			kind: 'SALE',
			sourceId: d.id,
			date: d.issueDate,
			label: d.subject,
			amountCents: d.totalCents,
			party: d.contact.name,
			category: d.category.label,
			reference: d.number ?? d.externalRef ?? '',
			note: d.externalSystem
		})),
		...payments.map((p): ArchiveRow => ({
			kind: 'SALE_PAYMENT',
			sourceId: p.id,
			date: p.date,
			label: p.methodDetail || p.method,
			amountCents: p.amountCents,
			reference: p.invoiceRef,
			note: p.externalSystem
		})),
		...entries.map((e): ArchiveRow => ({
			kind: 'CASH',
			sourceId: e.id,
			date: e.date,
			label: e.label,
			amountCents: e.lines
				.filter((l) => l.accountCode === accounts.cash)
				.reduce((sum, l) => sum + l.debitCents - l.creditCents, 0),
			account: 'Caisse',
			reference: e.pieceRef
		}))
	];
}

/** Copies what happened before a day as plain records; running it again adds only what is new */
export async function archiveBefore(before: string) {
	if (!isIsoDate(before)) throw new BusinessError('Indiquez une date valide.');
	return db().$transaction(
		async (tx) => {
			const known = new Set(
				(await tx.archivedRecord.findMany({ select: { kind: true, sourceId: true } })).map(
					(r) => `${r.kind}:${r.sourceId}`
				)
			);
			const fresh = (await candidates(tx, before)).filter(
				(r) => !known.has(`${r.kind}:${r.sourceId}`)
			);
			for (let index = 0; index < fresh.length; index += chunk) {
				await tx.archivedRecord.createMany({ data: fresh.slice(index, index + chunk) });
			}
			await recordActivity(tx, {
				action: 'ARCHIVE',
				entityType: 'ARCHIVE',
				detail: `${fresh.length} enregistrements avant le ${before}`
			});
			return { added: fresh.length, known: known.size };
		},
		{ timeout: 120_000 }
	);
}

export async function archiveSummary() {
	const [total, byKind, range] = await Promise.all([
		db().archivedRecord.count(),
		db().archivedRecord.groupBy({ by: ['kind'], _count: { _all: true } }),
		db().archivedRecord.aggregate({ _min: { date: true }, _max: { date: true } })
	]);
	return {
		total,
		byKind: byKind.map((row) => ({ kind: row.kind, count: row._count._all })),
		from: range._min.date ?? '',
		to: range._max.date ?? ''
	};
}

export const hasArchives = async () => (await db().archivedRecord.count()) > 0;

export async function searchArchives(filter: { q?: string; kind?: string; year?: string }) {
	const rows = await db().archivedRecord.findMany({
		where: {
			...(filter.kind && isArchiveKind(filter.kind) && { kind: filter.kind }),
			...(filter.year && /^\d{4}$/.test(filter.year) && { date: { startsWith: filter.year } })
		},
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	return rows.filter((r) =>
		matchesText(
			filter.q ?? '',
			r.label,
			r.party,
			r.category,
			r.account,
			r.reference,
			r.note,
			(r.amountCents / 100).toFixed(2).replace('.', ',')
		)
	);
}

export async function archiveYears() {
	const rows = await db().archivedRecord.findMany({ select: { date: true }, distinct: ['date'] });
	return [...new Set(rows.map((r) => r.date.slice(0, 4)))].sort().reverse();
}
