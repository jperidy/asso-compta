import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { collectionChecks } from '#lib/server/services/collection-checks';
import { counterSale } from '#lib/server/services/counter';
import { linkAutomatically, linkChosen, proposals } from '#lib/server/services/payment-matching';
import { freshDatabase } from './setup';

let productId: number;
let accountId: number;

const sell = (
	method: 'CARD' | 'HOLIDAY_VOUCHER' | 'OTHER' | 'TRANSFER',
	quantity: number,
	date = '2027-06-01'
) => counterSale({ date, items: [{ productId, quantity }], method, contactId: null });
const credit = (fitid: string, date: string, amountCents: number, label: string) =>
	db().bankTransaction.create({ data: { accountId, fitid, date, amountCents, label } });
const balance = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};
const bankBalance = () => balance('512');

beforeAll(async () => {
	await freshDatabase();
	productId = (
		await db().product.create({
			data: { name: 'Crêpe', unit: 'pièce', unitPriceCents: 250, atCounter: true }
		})
	).id;
	accountId = (
		await db().bankAccount.create({
			data: {
				bankId: '1',
				branchId: '1',
				number: '1',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2027-01-01',
				knownSince: '2027-01-01'
			}
		})
	).id;
});

describe('counter sales and the bank', () => {
	it('keeps holiday vouchers on 5118 until the ANCV refunds them, other means on the bank', async () => {
		await sell('HOLIDAY_VOUCHER', 4, '2027-05-20');
		await sell('OTHER', 1, '2027-05-20');
		const methods = await db().invoicePayment.findMany({ orderBy: { id: 'asc' } });
		expect(methods.map((payment) => payment.method)).toEqual(['HOLIDAY_VOUCHER', 'OTHER']);
		expect(await bankBalance()).toBe(250);
		expect(await balance('5118')).toBe(1000);
	});

	it('refuses a means the counter does not know', async () => {
		await expect(
			counterSale({
				date: '2027-06-01',
				items: [{ productId, quantity: 1 }],
				method: 'DIRECT_DEBIT',
				contactId: null
			})
		).rejects.toThrow('moyen de paiement');
	});

	it('links one card remittance to the several tickets it covers', async () => {
		await sell('CARD', 2);
		await sell('CARD', 3);
		await sell('CARD', 1);
		await credit('rem-1', '2027-06-03', 1500, 'REMISE CB NB003');
		const before = await proposals();
		expect(before.autoCount).toBe(1);
		expect(before.planned[0]!.payments.map((payment) => payment.invoiceRef)).toHaveLength(3);
		expect(await linkAutomatically()).toBe(1);

		const line = await db().bankTransaction.findFirstOrThrow({ where: { fitid: 'rem-1' } });
		const matches = await db().bankMatch.findMany({ where: { transactionId: line.id } });
		expect(matches).toHaveLength(3);
		expect(matches.reduce((sum, match) => sum + match.amountCents, 0)).toBe(1500);
		// Booked when taken: the link adds no entry and nothing is booked twice
		expect(await bankBalance()).toBe(250 + 1500);
		expect((await proposals()).unlinkedPayments).toBe(1);
	});

	it('links a chosen group, and refuses a total that is not the line', async () => {
		await sell('TRANSFER', 2, '2027-06-10');
		const line = await credit('vir-1', '2027-06-12', 500, 'VIR ASSOCIATION AMIE');
		const [open] = (await proposals()).planned;
		expect(open?.line.id).toBe(line.id);
		const wrong = await credit('vir-2', '2027-06-12', 700, 'VIR AUTRE');
		const ticket = await db().invoicePayment.findFirstOrThrow({ where: { method: 'TRANSFER' } });
		await expect(linkChosen(wrong.id, [-ticket.id])).rejects.toThrow('ne correspond pas');
		await linkChosen(line.id, [-ticket.id]);
		expect(await db().bankMatch.count({ where: { transactionId: line.id } })).toBe(1);
	});

	it('takes a till voucher out of 5118 when the ANCV transfer is linked', async () => {
		const voucher = await db().invoicePayment.findFirstOrThrow({
			where: { method: 'HOLIDAY_VOUCHER' }
		});
		const line = await credit('ancv-1', '2027-06-20', 975, 'VIR DRFIP ILE DE FRANCE P 1 BDR 2');
		const before = await bankBalance();
		expect(await linkAutomatically()).toBe(1);
		const match = await db().bankMatch.findFirstOrThrow({ where: { transactionId: line.id } });
		expect(match.salesDocumentId).toBe(voucher.salesDocumentId);
		expect(await balance('5118')).toBe(0);
		expect((await bankBalance()) - before).toBe(975);
		expect(await balance('6278')).toBe(25);
	});

	it('counts the tickets in the monthly gap with the bank', async () => {
		const checks = await collectionChecks('2027-07-15');
		const june = checks.gaps.find((gap) => gap.month === '2027-06');
		expect(june).toBeDefined();
		expect(june!.paymentsCents).toBeGreaterThan(0);
	});
});
