import { classifyCredit, type BankCredit } from './payment-matching';
import type { ReceiptMethodCode } from './sales-import';

/** Days after which a payment missing from the bank is worth a look, by method */
export const overdueDays: Partial<Record<ReceiptMethodCode, number>> = {
	CARD: 10,
	CHEQUE: 30,
	TRANSFER: 45
};

export const gapAlertCents = 200_000;

export interface PaymentFact {
	id: number;
	date: string;
	amountCents: number;
	method: ReceiptMethodCode;
	linked: boolean;
	reference: string;
}

export interface MonthlyGap {
	month: string;
	method: ReceiptMethodCode;
	paymentsCents: number;
	bankCents: number;
	cumulativeCents: number;
}

/** Month by month: what the sales tool says was taken, what the bank says it received */
export function monthlyGaps(payments: PaymentFact[], credits: BankCredit[]): MonthlyGap[] {
	const sums = new Map<string, { payments: number; bank: number }>();
	const add = (
		method: ReceiptMethodCode,
		month: string,
		side: 'payments' | 'bank',
		cents: number
	) => {
		const key = `${method}|${month}`;
		const sum = sums.get(key) ?? { payments: 0, bank: 0 };
		sum[side] += cents;
		sums.set(key, sum);
	};
	for (const payment of payments) {
		if (payment.method === 'CARD' || payment.method === 'CHEQUE') {
			add(payment.method, payment.date.slice(0, 7), 'payments', payment.amountCents);
		}
	}
	for (const credit of credits) {
		const kind = classifyCredit(credit.label);
		if (kind && (kind.method === 'CARD' || kind.method === 'CHEQUE')) {
			add(kind.method, credit.date.slice(0, 7), 'bank', credit.amountCents);
		}
	}
	const gaps: MonthlyGap[] = [];
	for (const method of ['CARD', 'CHEQUE'] as const) {
		let cumulative = 0;
		const months = [...sums.keys()]
			.filter((key) => key.startsWith(`${method}|`))
			.map((key) => key.split('|')[1]!)
			.sort();
		for (const month of months) {
			const sum = sums.get(`${method}|${month}`)!;
			cumulative += sum.bank - sum.payments;
			gaps.push({
				month,
				method,
				paymentsCents: sum.payments,
				bankCents: sum.bank,
				cumulativeCents: cumulative
			});
		}
	}
	return gaps;
}

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

export function overduePayments<Payment extends PaymentFact>(payments: Payment[], today: string) {
	return payments.filter((payment) => {
		const limit = overdueDays[payment.method];
		return (
			limit !== undefined && !payment.linked && dayNumber(today) - dayNumber(payment.date) > limit
		);
	});
}

export interface InvoiceFact {
	id: number;
	contactId: number;
	contactName: string;
	date: string;
	totalCents: number;
	reference: string;
}

const normalise = (name: string) =>
	name
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();

/** An invoice entered in the tool and another made here, for the same client, close in date and amount */
export function duplicateInvoices(external: InvoiceFact[], local: InvoiceFact[], days = 45) {
	const pairs: { external: InvoiceFact; local: InvoiceFact }[] = [];
	for (const outside of external) {
		for (const inside of local) {
			const sameClient =
				outside.contactId === inside.contactId ||
				normalise(outside.contactName) === normalise(inside.contactName);
			const tolerance = Math.max(100, Math.round(Math.abs(inside.totalCents) * 0.02));
			if (
				sameClient &&
				Math.abs(outside.totalCents - inside.totalCents) <= tolerance &&
				Math.abs(dayNumber(outside.date) - dayNumber(inside.date)) <= days
			) {
				pairs.push({ external: outside, local: inside });
			}
		}
	}
	return pairs;
}
