import { appAccounts, assertBalanced, reverseLines, type Draft } from '#lib/domain/accounting';
import { addDays, fiscalYearBounds, formatDate, isIsoDate, today } from '#lib/domain/dates';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { isLocked, lockMessage } from '#lib/domain/lock';
import { recordActivity } from './activity';

export async function assertOpen(tx: Tx, date: string) {
	const { lockedUntil } = await tx.organization.findUniqueOrThrow({
		where: { id: 1 },
		select: { lockedUntil: true }
	});
	if (isLocked(date, lockedUntil)) throw new BusinessError(lockMessage(lockedUntil));
}

export async function fiscalYearFor(tx: Tx, date: string, ignoreLock = false) {
	if (!isIsoDate(date)) throw new BusinessError('Date invalide.');
	if (!ignoreLock) await assertOpen(tx, date);
	const existing = await tx.fiscalYear.findFirst({
		where: { startDate: { lte: date }, endDate: { gte: date } }
	});
	if (existing) {
		if (existing.closed) {
			throw new BusinessError(`L’exercice ${existing.label} est clôturé (${formatDate(date)}).`);
		}
		return existing;
	}
	const organization = await tx.organization.findUniqueOrThrow({ where: { id: 1 } });
	const bounds = fiscalYearBounds(date, organization.fiscalYearStartMonth);
	return tx.fiscalYear.create({ data: bounds });
}

export async function post(
	tx: Tx,
	draft: Draft,
	source: { type: string; id: number },
	reversesId?: number,
	ignoreLock = false
) {
	assertBalanced(draft.lines);
	for (const code of new Set(draft.lines.map((line) => line.accountCode))) {
		const label = appAccounts[code];
		if (label) {
			await tx.account.upsert({
				where: { code },
				create: { code, label, custom: true },
				update: {}
			});
		}
	}
	const fiscalYear = await fiscalYearFor(tx, draft.date, ignoreLock);
	const last = await tx.journalEntry.aggregate({
		where: { fiscalYearId: fiscalYear.id },
		_max: { number: true }
	});
	const { lines, ...entry } = draft;
	const created = await tx.journalEntry.create({
		data: {
			...entry,
			fiscalYearId: fiscalYear.id,
			number: (last._max.number ?? 0) + 1,
			sourceType: source.type,
			sourceId: source.id,
			reversesId,
			lines: { create: lines }
		}
	});
	await recordActivity(tx, {
		action: reversesId ? 'REVERSE' : 'POST',
		entityType: source.type,
		entityId: source.id,
		detail: `${draft.journal} ${fiscalYear.label}-${created.number} ${draft.label}`
	});
	return created;
}

export async function reverseSource(
	tx: Tx,
	source: { type: string; id: number },
	journals?: string[],
	entryIds?: number[]
) {
	const entries = await tx.journalEntry.findMany({
		where: {
			sourceType: source.type,
			sourceId: source.id,
			reversesId: null,
			reversedBy: null,
			...(journals && { journal: { in: journals } }),
			...(entryIds && { id: { in: entryIds } })
		},
		include: { lines: true, fiscalYear: true },
		orderBy: { id: 'asc' }
	});
	for (const entry of entries) {
		const date = entry.fiscalYear.closed
			? await firstOpenDay(tx, entry.fiscalYear.endDate)
			: entry.date;
		await post(
			tx,
			{
				journal: entry.journal as Draft['journal'],
				date,
				label: entry.fiscalYear.closed
					? `Annulation (écriture du ${formatDate(entry.date)}) : ${entry.label}`
					: `Annulation : ${entry.label}`,
				pieceRef: entry.pieceRef,
				pieceDate: entry.pieceDate,
				lines: reverseLines(
					entry.lines.map(({ accountCode, auxCode, auxLabel, debitCents, creditCents }) => ({
						accountCode,
						auxCode,
						auxLabel,
						debitCents,
						creditCents
					}))
				)
			},
			source,
			entry.id
		);
	}
}

/** A closed year is never reopened: its corrections land on the first day of the year that is open */
async function firstOpenDay(tx: Tx, closedEnd: string) {
	let day = addDays(closedEnd, 1);
	for (;;) {
		const year = await tx.fiscalYear.findFirst({
			where: { startDate: { lte: day }, endDate: { gte: day } }
		});
		if (!year?.closed) return day;
		day = addDays(year.endDate, 1);
	}
}

export async function nextSequence(tx: Tx, key: string) {
	const sequence = await tx.sequence.upsert({
		where: { key },
		create: { key, next: 2 },
		update: { next: { increment: 1 } }
	});
	return sequence.next - 1;
}

export const listFiscalYears = () => db().fiscalYear.findMany({ orderBy: { startDate: 'desc' } });

// Years are only stored once something is posted to them, yet quotes and drafts need a filter too
export async function listPeriods(now = today()) {
	const [stored, organization, purchases, sales] = await Promise.all([
		listFiscalYears(),
		db().organization.findUniqueOrThrow({ where: { id: 1 } }),
		db().purchase.findMany({ select: { invoiceDate: true }, distinct: ['invoiceDate'] }),
		db().salesDocument.findMany({ select: { issueDate: true }, distinct: ['issueDate'] })
	]);
	const periods = new Map(
		stored.map(({ label, startDate, endDate }) => [label, { label, startDate, endDate }])
	);
	const dates = [now, ...purchases.map((p) => p.invoiceDate), ...sales.map((s) => s.issueDate)];
	for (const date of dates) {
		if ([...periods.values()].some((p) => p.startDate <= date && date <= p.endDate)) continue;
		const bounds = fiscalYearBounds(date, organization.fiscalYearStartMonth);
		periods.set(bounds.label, bounds);
	}
	return [...periods.values()].sort((a, b) => b.startDate.localeCompare(a.startDate));
}
