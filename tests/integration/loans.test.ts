import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import {
	addDrawdown,
	addLoanInstalment,
	getLoan,
	removeDrawdown,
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

describe('a loan paid out in several times', () => {
	it('keeps the past instalments and recomputes those to come', async () => {
		const loan = await saveLoan(
			{
				label: 'Prêt en deux fois',
				lender: '',
				principalCents: 1_200_000,
				startDate: '2027-01-01',
				notes: '',
				rateHundredths: 300,
				durationMonths: 12,
				firstDueDate: '2027-02-01'
			},
			undefined,
			'2027-01-02'
		);
		expect((await getLoan(loan.id))!.instalments).toHaveLength(12);

		await addDrawdown(loan.id, { date: '2027-01-10', amountCents: 600_000 }, '2027-01-11');
		const first = (await getLoan(loan.id))!.instalments[0]!;
		expect(first.interestCents).toBe(1500);

		await addDrawdown(loan.id, { date: '2027-03-10', amountCents: 600_000 }, '2027-03-11');
		const after = (await getLoan(loan.id))!.instalments;
		expect(after[0]!.interestCents).toBe(1500);
		expect(after.reduce((sum, item) => sum + item.principalCents, 0)).toBe(1_200_000);

		await expect(
			addDrawdown(loan.id, { date: '2027-04-10', amountCents: 1 }, '2027-04-11')
		).rejects.toThrow(/dépasse/);
		const { drawdowns } = (await getLoan(loan.id))!;
		await removeDrawdown(loan.id, drawdowns[1]!.id, '2027-03-11');
		expect((await listLoans('2027-03-11')).find((l) => l.id === loan.id)?.toDrawCents).toBe(
			600_000
		);
	});

	it('takes the lender from a contact, and shows its current name', async () => {
		const contact = await db().contact.create({
			data: { name: 'Crédit des rives', kind: 'SUPPLIER' }
		});
		const loan = await saveLoan({
			label: 'Prêt relié',
			lender: 'texte ignoré',
			contactId: contact.id,
			principalCents: 5000,
			startDate: '2027-01-01',
			notes: ''
		});
		expect(loan).toMatchObject({ contactId: contact.id, lender: 'Crédit des rives' });
		await db().contact.update({ where: { id: contact.id }, data: { name: 'Crédit des rives SA' } });
		expect((await listLoans()).find((l) => l.id === loan.id)?.lender).toBe('Crédit des rives SA');
		expect((await getLoan(loan.id))?.contact?.name).toBe('Crédit des rives SA');
	});

	it('refuses a contact that does not exist, and keeps the typed lender without one', async () => {
		await expect(
			saveLoan({
				label: 'x',
				lender: '',
				contactId: 99999,
				principalCents: 1,
				startDate: '2027-01-01',
				notes: ''
			})
		).rejects.toThrow('n’existe plus');
		const typed = await saveLoan({
			label: 'Texte seul',
			lender: 'Ancien prêteur',
			principalCents: 1,
			startDate: '2027-01-01',
			notes: ''
		});
		expect(typed).toMatchObject({ contactId: null, lender: 'Ancien prêteur' });
	});
});
