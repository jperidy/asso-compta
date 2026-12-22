import {
	accruedInterest,
	buildSchedule,
	drawnCapital,
	hasTerms,
	loanOutlook,
	monthlyPayment,
	nextInstalment,
	remainingCapital
} from '#lib/domain/loans';
import { addDays, formatDate, isIsoDate, today } from '#lib/domain/dates';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { post, reverseSource } from './ledger';

export interface LoanInput {
	label: string;
	lender: string;
	/** The lender as a contact: its name then replaces the text */
	contactId?: number | null;
	principalCents: number;
	startDate: string;
	notes: string;
	reference?: string;
	rateHundredths?: number;
	durationMonths?: number;
	firstDueDate?: string;
	drawDeadline?: string;
}

function validate(input: LoanInput) {
	if (!input.label.trim()) throw new BusinessError('Donnez un nom à l’emprunt.');
	if (input.principalCents <= 0) throw new BusinessError('Le capital emprunté doit être positif.');
	if (!isIsoDate(input.startDate)) throw new BusinessError('Date du contrat invalide.');
	if ((input.durationMonths ?? 0) > 600) throw new BusinessError('La durée dépasse 50 ans.');
	if ((input.rateHundredths ?? 0) > 3000) throw new BusinessError('Vérifiez le taux d’intérêt.');
	if (Boolean(input.durationMonths) !== Boolean(input.firstDueDate)) {
		throw new BusinessError('Indiquez la durée et la date de la première échéance ensemble.');
	}
}

const full = {
	instalments: { orderBy: { dueDate: 'asc' } },
	drawdowns: { orderBy: { date: 'asc' } }
} as const;

/** Replaces what is still to come; what is already due stays as recorded */
async function recompute(tx: Tx, loanId: number, now: string) {
	const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId }, include: full });
	if (!hasTerms(loan)) return 0;
	const past = loan.instalments.filter((instalment) => instalment.dueDate <= now);
	const rows = buildSchedule(loan, loan.drawdowns, past);
	await tx.loanInstalment.deleteMany({ where: { loanId, dueDate: { gt: now } } });
	await tx.loanInstalment.createMany({ data: rows.map((row) => ({ loanId, ...row })) });
	return rows.length;
}

export async function computeSchedule(loanId: number, now = today()) {
	const count = await db().$transaction(async (tx) => {
		const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId } });
		if (!hasTerms(loan)) {
			throw new BusinessError(
				'Complétez d’abord le taux, la durée et la première échéance de l’emprunt.'
			);
		}
		return recompute(tx, loanId, now);
	});
	return count;
}

const terms = ['principalCents', 'rateHundredths', 'durationMonths', 'firstDueDate'] as const;

export async function saveLoan(input: LoanInput, id?: number, now = today()) {
	validate(input);
	return db().$transaction(async (tx) => {
		const contact = input.contactId
			? await tx.contact.findUnique({ where: { id: input.contactId } })
			: null;
		if (input.contactId && !contact) throw new BusinessError('Ce contact n’existe plus.');
		input = { ...input, contactId: contact?.id ?? null, lender: contact?.name ?? input.lender };
		const before = id ? await tx.loan.findUniqueOrThrow({ where: { id } }) : null;
		const loan = id
			? await tx.loan.update({ where: { id }, data: input })
			: await tx.loan.create({ data: input });
		// A schedule typed by hand is only replaced when the terms it comes from change
		if (terms.some((key) => loan[key] !== before?.[key])) await recompute(tx, loan.id, now);
		return loan;
	});
}

export async function addDrawdown(
	loanId: number,
	input: { date: string; amountCents: number },
	now = today()
) {
	if (!isIsoDate(input.date)) throw new BusinessError('Date invalide.');
	if (input.amountCents <= 0) throw new BusinessError('Indiquez le montant reçu.');
	await db().$transaction(async (tx) => {
		const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId }, include: full });
		const total = loan.drawdowns.reduce((sum, d) => sum + d.amountCents, input.amountCents);
		if (total > loan.principalCents) {
			throw new BusinessError('Le total débloqué dépasse le capital emprunté.');
		}
		await tx.loanDrawdown.create({ data: { loanId, ...input } });
		await recompute(tx, loanId, now);
	});
}

export const removeDrawdown = (loanId: number, id: number, now = today()) =>
	db().$transaction(async (tx) => {
		await tx.loanDrawdown.deleteMany({ where: { id, loanId } });
		await recompute(tx, loanId, now);
	});

export const deleteLoan = (id: number) => db().loan.delete({ where: { id } });

export const getLoan = (id: number) =>
	db().loan.findUnique({ where: { id }, include: { ...full, contact: true } });

export async function listLoans(now = today()) {
	const loans = await db().loan.findMany({
		include: { ...full, contact: true },
		orderBy: { startDate: 'desc' }
	});
	return loans.map(({ instalments, drawdowns, contact, ...loan }) => {
		const drawn = drawnCapital(loan.principalCents, drawdowns, now);
		return {
			...loan,
			lender: contact?.name ?? loan.lender,
			remainingCents: remainingCapital(drawn, instalments, now),
			toDrawCents: loan.principalCents - drawn,
			next: nextInstalment(instalments, now) ?? null
		};
	});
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
	const drawn = drawnCapital(loan.principalCents, loan.drawdowns, date);
	return {
		remainingCents: remainingCapital(drawn, loan.instalments, date),
		toDrawCents: loan.principalCents - drawn,
		paymentCents: hasTerms(loan) ? monthlyPayment(loan) : null,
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

export async function outlook(now = today()) {
	const loans = await db().loan.findMany({ include: full });
	return loans.length ? { current: Number(now.slice(0, 4)), ...loanOutlook(loans, now) } : null;
}
