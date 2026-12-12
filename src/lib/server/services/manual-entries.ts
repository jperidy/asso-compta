import { reverseLines } from '#lib/domain/accounting';
import { addDays, isIsoDate } from '#lib/domain/dates';
import { manualLines, ManualEntryError, type ManualRow } from '#lib/domain/manual-entries';
import { db } from '../db';
import { BusinessError } from '../errors';
import { nextSequence, post, reverseSource } from './ledger';

const type = 'MANUAL';

export interface ManualEntryInput {
	date: string;
	label: string;
	pieceRef: string;
	rows: ManualRow[];
	/** Posts the mirror entry on the first day of the next fiscal year */
	reverse: boolean;
}

function checked(rows: ManualRow[], bankAccounts: string[]) {
	try {
		return manualLines(rows, bankAccounts);
	} catch (error) {
		if (error instanceof ManualEntryError) throw new BusinessError(error.message);
		throw error;
	}
}

export async function recordManualEntry(input: ManualEntryInput) {
	if (!input.label.trim()) throw new BusinessError('Donnez un libellé à l’écriture.');
	if (!isIsoDate(input.date)) throw new BusinessError('Date invalide.');
	return db().$transaction(async (tx) => {
		const banks = await tx.bankAccount.findMany({ select: { accountCode: true } });
		const lines = checked(
			input.rows,
			banks.map((bank) => bank.accountCode)
		);
		const codes = [...new Set(lines.map((line) => line.accountCode))];
		const known = await tx.account.findMany({ where: { code: { in: codes }, active: true } });
		const unknown = codes.filter((code) => !known.some((account) => account.code === code));
		if (unknown.length) {
			throw new BusinessError(`Compte inconnu ou désactivé : ${unknown.join(', ')}.`);
		}
		const id = await nextSequence(tx, 'manual');
		const draft = {
			journal: 'OD' as const,
			date: input.date,
			label: input.label.trim(),
			pieceRef: input.pieceRef.trim() || `OD-${String(id).padStart(5, '0')}`,
			pieceDate: input.date,
			lines
		};
		const entry = await post(tx, draft, { type, id });
		if (input.reverse) {
			const year = await tx.fiscalYear.findUniqueOrThrow({ where: { id: entry.fiscalYearId } });
			await post(
				tx,
				{
					...draft,
					date: addDays(year.endDate, 1),
					label: `Extourne : ${draft.label}`,
					lines: reverseLines(lines)
				},
				{ type, id }
			);
		}
		return entry.id;
	});
}

const include = {
	lines: { orderBy: { id: 'asc' } },
	fiscalYear: true,
	reversedBy: true
} as const;

/** The entries typed by hand, their reversals left aside: they are shown with them */
export async function listManualEntries() {
	const entries = await db().journalEntry.findMany({
		where: { sourceType: type, reversesId: null },
		include: { ...include, _count: { select: { attachments: true } } },
		orderBy: [{ date: 'desc' }, { id: 'desc' }]
	});
	const first = new Map<number, number>();
	for (const entry of entries) {
		first.set(entry.sourceId, Math.min(entry.id, first.get(entry.sourceId) ?? entry.id));
	}
	return entries
		.filter((entry) => first.get(entry.sourceId) === entry.id)
		.map(({ lines, ...entry }) => ({
			...entry,
			amountCents: lines.reduce((sum, line) => sum + line.debitCents, 0),
			cancelled: entry.reversedBy !== null
		}));
}

export async function getManualEntry(id: number) {
	const entry = await db().journalEntry.findFirst({
		where: { id, sourceType: type, reversesId: null },
		include: { ...include, attachments: { orderBy: { id: 'asc' } } }
	});
	if (!entry) return null;
	const [first, extourne] = await db().journalEntry.findMany({
		where: { sourceType: type, sourceId: entry.sourceId, reversesId: null },
		orderBy: { id: 'asc' }
	});
	if (first!.id !== id) return null;
	const accounts = await db().account.findMany({
		where: { code: { in: entry.lines.map((line) => line.accountCode) } }
	});
	const labels = new Map(accounts.map((account) => [account.code, account.label]));
	return {
		...entry,
		lines: entry.lines.map((line) => ({
			...line,
			accountLabel: labels.get(line.accountCode) ?? ''
		})),
		extourne: extourne ?? null,
		cancelled: entry.reversedBy !== null
	};
}

/** The entry and its reversal go together */
export async function cancelManualEntry(id: number) {
	await db().$transaction(async (tx) => {
		const entry = await tx.journalEntry.findFirst({
			where: { id, sourceType: type, reversesId: null },
			include: { reversedBy: true }
		});
		if (!entry) throw new BusinessError('Cette écriture n’existe pas.');
		if (entry.reversedBy) throw new BusinessError('Cette écriture est déjà annulée.');
		await reverseSource(tx, { type, id: entry.sourceId }, ['OD']);
	});
}
