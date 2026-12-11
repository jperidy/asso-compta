import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import {
	addLoanInstalment,
	cancelLoanInterest,
	deleteLoan,
	listLoans,
	postLoanInterest,
	proposeLoanInterest,
	saveLoan
} from '#lib/server/services/loans';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let loanId: number;
let yearId: number;

beforeAll(async () => {
	context = await freshDatabase();
	yearId = (
		await db().fiscalYear.create({
			data: { label: '2026', startDate: '2026-01-01', endDate: '2026-12-31' }
		})
	).id;
	loanId = (
		await saveLoan({
			label: 'Prêt du bateau',
			lender: 'La banque',
			principalCents: 100000,
			startDate: '2025-01-15',
			notes: ''
		})
	).id;
	await addLoanInstalment(loanId, {
		dueDate: '2026-12-15',
		principalCents: 5000,
		interestCents: 500
	});
	await addLoanInstalment(loanId, {
		dueDate: '2027-01-15',
		principalCents: 5000,
		interestCents: 400
	});
});
afterAll(() => context.dispose());

const balanceOf = async (code: string) => {
	const lines = await db().journalLine.findMany({ where: { accountCode: code } });
	return lines.reduce((sum, line) => sum + line.debitCents - line.creditCents, 0);
};

describe('loans', () => {
	it('refuses a loan without capital and an empty instalment', async () => {
		await expect(
			saveLoan({ label: 'x', lender: '', principalCents: 0, startDate: '2026-01-01', notes: '' })
		).rejects.toThrow('capital');
		await expect(
			addLoanInstalment(loanId, { dueDate: '2026-02-01', principalCents: 0, interestCents: 0 })
		).rejects.toThrow('Indiquez');
	});

	it('lists the capital left and the next instalment', async () => {
		const [loan] = await listLoans('2026-12-20');
		expect(loan?.remainingCents).toBe(95000);
		expect(loan?.next?.dueDate).toBe('2027-01-15');
	});

	it('posts the accrued interest with its reversal the next day, once', async () => {
		const proposal = await proposeLoanInterest(yearId);
		expect(proposal.rows.map((row) => row.accruedCents)).toEqual([206]);
		await postLoanInterest(yearId);
		expect(await balanceOf('6611')).toBe(0);
		const entries = await db().journalEntry.findMany({
			where: { sourceType: 'LOANACCRUAL' },
			orderBy: { id: 'asc' }
		});
		expect(entries.map((entry) => entry.date)).toEqual(['2026-12-31', '2027-01-01']);
		await expect(postLoanInterest(yearId)).rejects.toThrow('déjà passés');
		await cancelLoanInterest(yearId);
		expect((await proposeLoanInterest(yearId)).posted).toBe(false);
	});

	it('deletes the schedule with the loan', async () => {
		await deleteLoan(loanId);
		expect(await db().loanInstalment.count()).toBe(0);
	});
});
