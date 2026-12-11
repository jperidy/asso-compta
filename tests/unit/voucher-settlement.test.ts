import { describe, expect, it } from 'vitest';
import { settleVouchers } from '#lib/domain/voucher-settlement';
import { classifyCredit, matchCredits } from '#lib/domain/payment-matching';

const voucher = (id: number, amountCents: number) => ({ id, amountCents });

describe('settling vouchers', () => {
	it('finds the vouchers whose face value less the commission was received', () => {
		const settled = settleVouchers(78975, [
			voucher(1, 5000),
			voucher(2, 20000),
			voucher(3, 30000),
			voucher(4, 25000),
			voucher(5, 1000)
		]);
		expect(settled).toEqual({ paymentIds: [1, 2, 3, 4, 5], commissionCents: 2025 });
	});

	it('takes the oldest vouchers when several groups fit', () => {
		const settled = settleVouchers(19500, [
			voucher(1, 10000),
			voucher(2, 10000),
			voucher(3, 10000)
		]);
		expect(settled?.paymentIds).toEqual([1, 2]);
	});

	it('gives up when no group is close', () => {
		expect(settleVouchers(50000, [voucher(1, 10000), voucher(2, 10000)])).toBeNull();
		expect(settleVouchers(0, [voucher(1, 10000)])).toBeNull();
	});

	it('reads the issuer transfer, and matches it with its commission', () => {
		expect(classifyCredit('VIR DRFIP ILE DE FRANCE P 112100E001P001 BDR 066757427')).toMatchObject({
			method: 'HOLIDAY_VOUCHER'
		});
		const { auto, unmatched } = matchCredits(
			[
				{
					id: 7,
					date: '2026-11-17',
					amountCents: 19500,
					label: 'VIR DRFIP ILE DE FRANCE P 1 BDR 2'
				}
			],
			[
				{
					id: 1,
					date: '2026-09-01',
					amountCents: 10000,
					method: 'HOLIDAY_VOUCHER',
					invoiceRef: ''
				},
				{ id: 2, date: '2026-10-01', amountCents: 10000, method: 'HOLIDAY_VOUCHER', invoiceRef: '' }
			]
		);
		expect(unmatched).toEqual([]);
		expect(auto).toEqual([{ creditId: 7, paymentIds: [1, 2], commissionCents: 500 }]);
	});
});
