import { db } from '../db';
import { BusinessError } from '../errors';
import type { PaymentMethod } from '../generated/prisma/client';
import { sellAtCounter } from './sales';

const walkIn = 'Client de passage';
export const counterMethods = [
	'CASH',
	'CARD',
	'CHEQUE',
	'HOLIDAY_VOUCHER',
	'TRANSFER',
	'OTHER'
] as const;

async function customer(contactId: number | null) {
	if (contactId) return contactId;
	const known = await db().contact.findUnique({ where: { name: walkIn } });
	return (known ?? (await db().contact.create({ data: { name: walkIn, kind: 'CLIENT' } }))).id;
}

async function incomeCategory() {
	const income = await db().category.findMany({ where: { kind: 'INCOME', active: true } });
	const found = income.find((item) => item.accountCode === '707') ?? income[0];
	if (!found) throw new BusinessError('Aucune catégorie de recettes n’est disponible.');
	return found;
}

export interface CounterInput {
	date: string;
	items: { productId: number; quantity: number }[];
	method: PaymentMethod;
	contactId: number | null;
}

export async function counterSale(input: CounterInput) {
	if (!counterMethods.includes(input.method as (typeof counterMethods)[number])) {
		throw new BusinessError('Choisissez un moyen de paiement.');
	}
	const wanted = input.items.filter((item) => item.quantity > 0);
	const products = await db().product.findMany({
		where: { id: { in: wanted.map((item) => item.productId) }, atCounter: true }
	});
	const lines = wanted.map((item) => {
		const product = products.find((candidate) => candidate.id === item.productId);
		if (!product) throw new BusinessError('Un article n’est plus au catalogue.');
		return {
			designation: product.name,
			quantityHundredths: item.quantity * 100,
			unit: product.unit,
			unitPriceCents: product.unitPriceCents
		};
	});
	if (!lines.length) throw new BusinessError('Ajoutez au moins un article.');
	return sellAtCounter({
		issueDate: input.date,
		contactId: await customer(input.contactId),
		categoryId: (await incomeCategory()).id,
		lines,
		paymentMethod: input.method
	});
}

export const ticket = async (id: number) =>
	id > 0
		? db().salesDocument.findFirst({
				where: { id, counter: true },
				select: { id: true, number: true, totalCents: true }
			})
		: null;

/** What the day brought, by means of payment, and what the till should hold */
export async function daySummary(date: string) {
	const tickets = await db().salesDocument.findMany({
		where: { counter: true, issueDate: date },
		include: { invoicePayments: true, contact: true },
		orderBy: { id: 'asc' }
	});
	const live = tickets.filter((ticket) => ticket.status !== 'CANCELLED');
	const byMethod = new Map<string, number>();
	for (const payment of live.flatMap((ticket) => ticket.invoicePayments)) {
		byMethod.set(payment.method, (byMethod.get(payment.method) ?? 0) + payment.amountCents);
	}
	return {
		tickets,
		count: live.length,
		totalCents: live.reduce((sum, ticket) => sum + ticket.totalCents, 0),
		byMethod: [...byMethod].map(([method, cents]) => ({ method, cents })),
		cashCents: byMethod.get('CASH') ?? 0
	};
}
