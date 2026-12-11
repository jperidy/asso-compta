import { describe, expect, it } from 'vitest';
import { bankShare } from '#lib/domain/payments';
describe('bankShare with unbanked payments', () => {
	it('keeps cheques still held and waived claims away from the bank', () => {
		const held = bankShare({
			totalCents: 10000,
			payments: [{ amountCents: 10000, method: 'CHEQUE', inHand: true, depositOperationId: null }],
			matches: []
		});
		expect(held.bankableCents).toBe(0);
		const deposited = bankShare({
			totalCents: 10000,
			payments: [{ amountCents: 10000, method: 'CHEQUE', inHand: true, depositOperationId: 4 }],
			matches: []
		});
		expect(deposited.bankableCents).toBe(10000);
		expect(
			bankShare({
				totalCents: 5000,
				payments: [{ amountCents: 5000, method: 'WAIVER' }],
				matches: []
			}).bankableCents
		).toBe(0);
	});
});
