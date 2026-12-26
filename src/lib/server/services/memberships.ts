import { isIsoDate } from '#lib/domain/dates';
import { distinctTypes, typeKey, typeName } from '#lib/domain/mail-audience';
import { period } from '#lib/domain/members';
import { matchesText } from '#lib/domain/search';
import { db } from '../db';
import { BusinessError } from '../errors';
import type { PaymentMethod } from '../generated/prisma/client';
import { displayName, listPeople, validityRules } from './members';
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

export const membershipSources = ['INCOME', 'IMPORT', 'MANUAL'] as const;
export type MembershipSource = (typeof membershipSources)[number];

export interface MembershipFilter {
	q?: string;
	type?: string;
	source?: MembershipSource;
}

/**
 * Every membership of a year, wherever it was noted: income recorded here, titles imported from the booking
 * tool or added on a person's record. The titles are only shown: their entries come from the sales import.
 */
export async function allMemberships(
	year: number,
	{ q = '', type, source }: MembershipFilter = {}
) {
	const [incomes, titles, rules] = await Promise.all([
		listMemberships(year),
		db().subscription.findMany({
			where: { year, nature: 'MEMBERSHIP' },
			include: { person: true }
		}),
		validityRules()
	]);
	const { from, to } = period(year, rules.membership);
	const rows = [
		...incomes.map((m) => ({
			id: `r${m.id}`,
			href: `/contacts/${m.contactId}`,
			name: m.contact.name,
			type: '',
			from: m.periodStart,
			to: m.periodEnd,
			source: 'INCOME' as MembershipSource,
			amountCents: m.amountCents
		})),
		...titles.map((t) => ({
			id: `t${t.id}`,
			href: `/adherents/${t.personId}`,
			name: displayName(t.person),
			type: typeName(t.sourceTitle || t.sourceType),
			from,
			to,
			source: (t.manual ? 'MANUAL' : 'IMPORT') as MembershipSource,
			amountCents: t.amountCents
		}))
	];
	return {
		types: distinctTypes(rows.map((row) => row.type)),
		rows: rows
			.filter(
				(row) =>
					matchesText(q, row.name, row.type) &&
					(!type || typeKey(row.type) === typeKey(type)) &&
					(!source || row.source === source)
			)
			.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
	};
}

/** How many people of the register have a membership valid on a day */
export const currentInRegister = async (date: string) =>
	(await listPeople({ q: '', criteria: [], household: null, date })).counters['a-jour'];
