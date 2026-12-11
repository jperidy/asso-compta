import { accruedInterest, nextInstalment, remainingCapital } from '#lib/domain/loans';
import { addDays, formatDate, isIsoDate, today } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';

export interface LoanInput {
	label: string;
	lender: string;
	principalCents: number;
	startDate: string;
	notes: string;
}

function validate(input: LoanInput) {
	if (!input.label.trim()) throw new BusinessError('Donnez un nom à l’emprunt.');
	if (input.principalCents <= 0) throw new BusinessError('Le capital emprunté doit être positif.');
	if (!isIsoDate(input.startDate)) throw new BusinessError('Date de début invalide.');
}

export async function saveLoan(input: LoanInput, id?: number) {
	validate(input);
	return id ? db().loan.update({ where: { id }, data: input }) : db().loan.create({ data: input });
}

export const deleteLoan = (id: number) => db().loan.delete({ where: { id } });

export const getLoan = (id: number) =>
	db().loan.findUnique({
		where: { id },
		include: { instalments: { orderBy: { dueDate: 'asc' } } }
	});

export async function listLoans(now = today()) {
	const loans = await db().loan.findMany({
		include: { instalments: true },
		orderBy: { startDate: 'desc' }
	});
	return loans.map(({ instalments, ...loan }) => ({
		...loan,
		remainingCents: remainingCapital(loan.principalCents, instalments, now),
		next: nextInstalment(instalments, now) ?? null
	}));
}

export async function addLoanInstalment(
	loanId: number,
	input: { dueDate: string; principalCents: number; interestCents: number }
) {
	if (!isIsoDate(input.dueDate)) throw new BusinessError('Date invalide.');
	if (
		input.principalCents < 0 ||
		input.interestCents < 0 ||
		input.principalCents + input.interestCents === 0
	) {
		throw new BusinessError('Indiquez le capital et les intérêts de l’échéance.');
	}
	return db().loanInstalment.create({ data: { loanId, ...input } });
}

export const removeLoanInstalment = (loanId: number, id: number) =>
	db().loanInstalment.deleteMany({ where: { id, loanId } });

export async function loanFigures(id: number, date: string) {
	const loan = await getLoan(id);
	if (!loan) return null;
	return {
		remainingCents: remainingCapital(loan.principalCents, loan.instalments, date),
		accruedCents: accruedInterest(loan.instalments, loan.startDate, date)
	};
}

const accrualSource = (yearId: number) => ({ type: 'LOANACCRUAL', id: yearId });
const accruedAccount = '1688';

const isPosted = (yearId: number) =>
	db().journalEntry.count({
		where: { sourceType: 'LOANACCRUAL', sourceId: yearId, reversesId: null, reversedBy: null }
	});

export async function proposeLoanInterest(yearId: number) {
	const year = await db().fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
	const loans = await db().loan.findMany({ include: { instalments: true } });
	const rows = loans
		.map((loan) => ({
			loanId: loan.id,
			label: loan.label,
			accruedCents: accruedInterest(loan.instalments, loan.startDate, year.endDate)
		}))
		.filter((row) => row.accruedCents > 0);
	return { year, rows, posted: (await isPosted(yearId)) > 0 };
}

export async function postLoanInterest(yearId: number) {
	const { year, rows, posted } = await proposeLoanInterest(yearId);
	if (year.closed) throw new BusinessError(`L’exercice ${year.label} est clôturé.`);
	if (posted) throw new BusinessError('Les intérêts courus de cet exercice sont déjà passés.');
	if (!rows.length) throw new BusinessError('Aucun intérêt couru à comptabiliser.');
	const total = rows.reduce((sum, row) => sum + row.accruedCents, 0);
	const lines = [
		{ accountCode: '6611', debitCents: total, creditCents: 0 },
		{ accountCode: accruedAccount, debitCents: 0, creditCents: total }
	];
	return db().$transaction(async (tx) => {
		const label = `Intérêts courus des emprunts au ${formatDate(year.endDate)}`;
		await post(
			tx,
			{
				journal: 'OD',
				date: year.endDate,
				label,
				pieceRef: `ICNE-${year.label}`,
				pieceDate: year.endDate,
				lines
			},
			accrualSource(yearId)
		);
		await post(
			tx,
			{
				journal: 'OD',
				date: addDays(year.endDate, 1),
				label: `Extourne : ${label}`,
				pieceRef: `ICNE-${year.label}`,
				pieceDate: year.endDate,
				lines: lines.map((line) => ({
					...line,
					debitCents: line.creditCents,
					creditCents: line.debitCents
				}))
			},
			accrualSource(yearId),
			undefined,
			true
		);
		return total;
	});
}

export const cancelLoanInterest = (yearId: number) =>
	db().$transaction((tx) => reverseSource(tx, accrualSource(yearId), ['OD']));
