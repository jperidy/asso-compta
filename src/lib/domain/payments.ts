/** What was paid of a document, in the sign of the document (an expense or an invoice: positive) */
/** Whether new expenses are usually entered already paid: only said once there is enough history to tell */
export function usualPaid(recentWerePaid: boolean[], minimum = 5): 'yes' | 'no' | '' {
	if (recentWerePaid.length < minimum) return '';
	const paid = recentWerePaid.filter(Boolean).length;
	if (paid * 2 === recentWerePaid.length) return '';
	return paid * 2 > recentWerePaid.length ? 'yes' : 'no';
}

export const paidOf = (payments: { amountCents: number }[]) =>
	payments.reduce((sum, payment) => sum + payment.amountCents, 0);

export const remainingOf = (totalCents: number, payments: { amountCents: number }[]) =>
	totalCents - paidOf(payments);

export const isSettled = (totalCents: number, payments: { amountCents: number }[]) =>
	payments.length > 0 && Math.abs(paidOf(payments)) >= Math.abs(totalCents);

/** The payment settling a document is the last one; it gives the date and the method shown */
export const lastPayment = <T extends { date: string; id: number }>(payments: T[]) =>
	[...payments].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).at(-1);

interface Held {
	totalCents: number;
	payments: {
		amountCents: number;
		method: string;
		inHand?: boolean;
		depositOperationId?: number | null;
	}[];
	matches: { amountCents: number }[];
}

/**
 * What a bank line can still take of a document, and how much of it is already paid. Cash, waived
 * claims and cheques still held never reach the bank on their own, and what a link already covers is taken. Amounts keep the document's sign.
 */
export function bankShare({ totalCents, payments, matches }: Held) {
	const sign = totalCents < 0 ? -1 : 1;
	const sum = (rows: { amountCents: number }[]) =>
		rows.reduce((total, row) => total + sign * row.amountCents, 0);
	const unbanked = (p: Held['payments'][number]) =>
		p.method === 'CASH' || p.method === 'WAIVER' || (p.inHand && !p.depositOperationId);
	const cash = sum(payments.filter(unbanked));
	const matched = sum(matches);
	const paid = sum(payments);
	return {
		bankableCents: sign * Math.max(0, sign * totalCents - cash - matched),
		// Paid by a means other than cash, and not yet tied to a bank line
		settledCents: sign * Math.max(0, paid - cash - matched),
		unpaidCents: sign * Math.max(0, sign * totalCents - paid)
	};
}
