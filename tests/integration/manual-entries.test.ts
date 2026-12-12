import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { accountantArchive } from '#lib/server/exports/accounting';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { integrityReport } from '#lib/server/services/integrity';
import {
	cancelManualEntry,
	getManualEntry,
	listManualEntries,
	recordManualEntry
} from '#lib/server/services/manual-entries';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const prepaid = {
	date: '2026-12-31',
	label: 'Assurance payée d’avance',
	pieceRef: '',
	rows: [
		{ accountCode: '486', debitCents: 80000, creditCents: 0 },
		{ accountCode: '616', debitCents: 0, creditCents: 80000 }
	],
	reverse: true
};

const balance = async (accountCode: string, year: string) => {
	const lines = await db().journalLine.findMany({
		where: { accountCode, entry: { fiscalYear: { label: year } } }
	});
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

describe('manual entries', () => {
	let id: number;

	it('posts the entry and its reversal on the first day of the next year', async () => {
		id = await recordManualEntry(prepaid);
		const entry = (await getManualEntry(id))!;
		expect(entry).toMatchObject({ journal: 'OD', date: '2026-12-31', pieceRef: 'OD-00001' });
		expect(entry.extourne?.date).toBe('2027-01-01');
		expect(await balance('486', '2026')).toBe(80000);
		expect(await balance('486', '2027')).toBe(-80000);
		expect(await listManualEntries()).toMatchObject([{ id, amountCents: 80000, cancelled: false }]);
		expect(await getManualEntry(entry.extourne!.id)).toBeNull();
	});

	it('refuses an account outside the chart and writes nothing', async () => {
		const before = await db().journalEntry.count();
		await expect(
			recordManualEntry({
				...prepaid,
				rows: [{ accountCode: '99999', debitCents: 1, creditCents: 0 }, prepaid.rows[1]!]
			})
		).rejects.toThrow('équilibrée');
		await expect(
			recordManualEntry({
				...prepaid,
				rows: [{ accountCode: '99999', debitCents: 80000, creditCents: 0 }, prepaid.rows[1]!]
			})
		).rejects.toThrow('Compte inconnu');
		expect(await db().journalEntry.count()).toBe(before);
	});

	it('keeps a supporting document, in the accountant archive and through a backup', async () => {
		const file = new File([Buffer.from('%PDF-1.4 demo')], 'contrat.pdf');
		await attach({ journalEntryId: id }, file);
		expect((await getManualEntry(id))!.attachments).toHaveLength(1);
		const year = await db().fiscalYear.findUniqueOrThrow({ where: { label: '2026' } });
		const archive = await accountantArchive(year.id);
		expect(Buffer.from(archive.content).toString('latin1')).toContain('justificatifs/OD-00001_');
		const backup = await createBackup();
		await restoreBackup(await readBackup(backup));
		expect((await getManualEntry(id))!.attachments).toHaveLength(1);
	});

	it('cancels both entries, once, and leaves the books consistent', async () => {
		await cancelManualEntry(id);
		expect(await balance('486', '2026')).toBe(0);
		expect(await balance('486', '2027')).toBe(0);
		expect((await getManualEntry(id))!.cancelled).toBe(true);
		await expect(cancelManualEntry(id)).rejects.toThrow('déjà annulée');
		expect((await integrityReport()).errors).toBe(0);
	});

	it('refuses a locked period', async () => {
		await db().organization.update({ where: { id: 1 }, data: { lockedUntil: '2026-12-31' } });
		await expect(recordManualEntry(prepaid)).rejects.toThrow();
	});
});
