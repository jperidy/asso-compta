import { isIsoDate } from '#lib/domain/dates';
import { db } from '../db';
import { BusinessError } from '../errors';
import type { PaymentMethod } from '../generated/prisma/client';
import { recordIncome } from './operations';

export interface MembershipInput {
	contactId: number;
	periodStart: string;
	periodEnd: string;
	date: string;
	amountCents: number;
	method: PaymentMethod;
}

export async function recordMembership(input: MembershipInput) {
	if (![input.date, input.periodStart, input.periodEnd].every(isIsoDate)) {
		throw new BusinessError('Les dates de la cotisation sont invalides.');
	}
	if (input.periodEnd < input.periodStart) {
		throw new BusinessError('La fin de la période précède son début.');
	}
	const contact = await db().contact.findUniqueOrThrow({ where: { id: input.contactId } });
	const category = await db().category.findFirst({
		where: { kind: 'INCOME', accountCode: '756', active: true }
	});
	if (!category)
		throw new BusinessError('Aucune catégorie de recette n’est rattachée aux cotisations (756).');
	return db().$transaction(async (tx) => {
		const operationId = await recordIncome(
			{
				date: input.date,
				label: `Cotisation ${contact.name}`,
				amountCents: input.amountCents,
				method: input.method
			},
			category.id,
			tx
		);
		return tx.membership.create({
			data: {
				contactId: input.contactId,
				periodStart: input.periodStart,
				periodEnd: input.periodEnd,
				amountCents: input.amountCents,
				operationId
			}
		});
	});
}

export const listMemberships = (year?: number) =>
	db().membership.findMany({
		where: year
			? { periodStart: { lte: `${year}-12-31` }, periodEnd: { gte: `${year}-01-01` } }
			: undefined,
		include: { contact: true },
		orderBy: [{ periodEnd: 'desc' }, { id: 'desc' }]
	});

/** Members whose paid period covers the day */
export const currentMembers = async (day: string) => {
	const rows = await db().membership.findMany({
		where: { periodStart: { lte: day }, periodEnd: { gte: day } },
		include: { contact: true }
	});
	return [...new Map(rows.map((row) => [row.contactId, row.contact])).values()].sort((a, b) =>
		a.name.localeCompare(b.name, 'fr')
	);
};
