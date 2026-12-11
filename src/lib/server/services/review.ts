import { isIsoDate } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import { recordActivity } from './activity';

export interface ReviewInput {
	reviewedOn: string;
	reviewer: string;
	remark: string;
}

export async function recordReview(yearId: number, input: ReviewInput) {
	if (!input.reviewer.trim()) throw new BusinessError('Indiquez qui a validé les comptes.');
	if (!isIsoDate(input.reviewedOn)) throw new BusinessError('Date de validation invalide.');
	return db().$transaction(async (tx) => {
		const year = await tx.fiscalYear.findUniqueOrThrow({ where: { id: yearId } });
		if (year.closed) throw new BusinessError('Cet exercice est déjà clôturé.');
		const review = await tx.accountantReview.create({
			data: { fiscalYearId: yearId, ...input, reviewer: input.reviewer.trim() }
		});
		await recordActivity(tx, {
			action: 'REVIEW',
			entityType: 'FISCAL_YEAR',
			entityId: yearId,
			detail: `Validation du cabinet (${input.reviewer.trim()}) le ${input.reviewedOn}`
		});
		return review;
	});
}

export const listReviews = (yearId: number) =>
	db().accountantReview.findMany({
		where: { fiscalYearId: yearId },
		orderBy: [{ reviewedOn: 'desc' }, { id: 'desc' }]
	});
