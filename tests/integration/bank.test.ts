import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseOfx } from '#lib/domain/ofx';
import { db } from '#lib/server/db';
import * as bank from '#lib/server/services/bank';
import { saveContact } from '#lib/server/services/directory';
import * as operations from '#lib/server/services/operations';
import * as purchases from '#lib/server/services/purchases';
import { statement } from '../fixtures/ofx';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let fuel: number;
let bill: number;
let alreadyPaid: number;

const file = statement(
	{
		balance: '1000.00',
		lines: [
			['D1', '20270305', '-100.00', 'VIR STATION DU PORT'],
			['D2', '20270306', '-40.00', 'PRLV STATION DU PORT'],
			['C1', '20270310', '250.00', 'REMISE CB 123'],
			['T1', '20270312', '-500.00', 'VIR EPARGNE'],
			['E1', '20270315', '-120.00', 'ECHEANCE PRET']
		]
	},
	{
		account: '00000000002',
		savings: true,
		balance: '500.00',
		lines: [['T2', '20270312', '500.00', 'VIR EPARGNE']]
	}
);

const lineOf = (fitid: string) => db().bankTransaction.findFirstOrThrow({ where: { fitid } });

const balanceOf = async (accountCode: string) => {
	const { _sum } = await db().journalLine.aggregate({
		where: { accountCode },
		_sum: { debitCents: true, creditCents: true }
	});
	return (_sum.debitCents ?? 0) - (_sum.creditCents ?? 0);
};

beforeAll(async () => {
	context = await freshDatabase();
	supplier = (
		await saveContact({
			name: 'Station du port',
			kind: 'SUPPLIER',
			attention: '',
			address: '',
			zipCode: '',
			city: '',
			email: '',
			phone: '',
			siret: '',
			iban: '',
			notes: '',
			defaultCategoryId: null
		})
	).id;
	fuel = (await category('Carburant')).id;
	const input = {
		contactId: supplier,
		claimantName: '',
		label: 'Essence',
		supplierRef: '',
		invoiceDate: '2027-03-01',
		dueDate: null,
		amountCents: 10000,
		categoryId: fuel,
		needsReview: false
	};
	bill = (await purchases.createPurchase(input)).id;
	alreadyPaid = (
		await purchases.createPurchase(
			{ ...input, amountCents: 4000 },
			{ paymentDate: '2027-03-06', paymentMethod: 'DIRECT_DEBIT' }
		)
	).id;
});
afterAll(() => context.dispose());

describe('bank statements', () => {
	it('imports accounts and operations once, without booking anything', async () => {
		const entries = await db().journalEntry.count();
		expect(await bank.importStatements(parseOfx(file))).toMatchObject({ created: 6, skipped: 0 });
		expect(await bank.importStatements(parseOfx(file))).toMatchObject({ created: 0, skipped: 6 });
		expect(await db().journalEntry.count()).toBe(entries);
		const { accounts } = await bank.overview();
		expect(accounts.map((a) => a.accountCode)).toEqual(['512', '512101']);
	});

	it('warns about a hole between two statements', async () => {
		const later = statement({
			start: '20270501',
			end: '20270531',
			balance: '1000.00',
			lines: []
		});
		expect((await bank.importStatements(parseOfx(later))).warnings).toHaveLength(1);
	});

	it('pays an open bill and links a paid one without booking it again', async () => {
		const entries = await db().journalEntry.count();
		expect(await bank.reconcileObvious()).toBe(2);
		expect(await db().journalEntry.count()).toBe(entries + 1);
		const paid = await purchases.getPurchase(bill);
		expect(paid).toMatchObject({ paymentDate: '2027-03-05', paymentMethod: 'TRANSFER' });
		await expect(purchases.unpayPurchase(bill)).rejects.toThrow('rapprochement');
		await expect(purchases.cancelPurchase(alreadyPaid)).rejects.toThrow('rapprochement');
	});

	it('undoes only the payment the reconciliation created', async () => {
		await bank.undo((await lineOf('D1')).id);
		await bank.undo((await lineOf('D2')).id);
		expect((await purchases.getPurchase(bill))?.paymentDate).toBeNull();
		expect((await purchases.getPurchase(alreadyPaid))?.paymentDate).toBe('2027-03-06');
	});

	it('requires the selection to add up to the operation', async () => {
		const { id } = await lineOf('D1');
		await expect(bank.reconcile(id, [`purchase:${alreadyPaid}`])).rejects.toThrow('total');
		await expect(bank.reconcile(id, [])).rejects.toThrow('disponibles');
	});

	it('links a movement already entered by hand', async () => {
		await operations.recordCashDeposit({
			date: '2027-03-20',
			label: 'Dépôt',
			amountCents: 3000,
			method: 'CASH'
		});
		const deposit = statement({
			end: '20270331',
			balance: '1030.00',
			lines: [['Z1', '20270321', '30.00', 'VERSEMENT ESPECES']]
		});
		await bank.importStatements(parseOfx(deposit));
		const { id } = await lineOf('Z1');
		const [movement] = (await bank.candidates()).filter((c) => c.key.startsWith('operation:'));
		const entries = await db().journalEntry.count();
		await bank.reconcile(id, [movement!.key]);
		expect(await db().journalEntry.count()).toBe(entries);
	});

	it('applies rules without touching lines that may settle a bill', async () => {
		const income = (await category('Prestations de services')).id;
		await bank.saveRule({ pattern: 'remise cb', categoryId: income, accountCode: '' });
		await bank.saveRule({ pattern: 'station', categoryId: fuel, accountCode: '' });
		await bank.saveRule({ pattern: 'epargne', categoryId: null, accountCode: '58' });
		expect(await bank.applyRules()).toBe(3);
		expect((await lineOf('D1')).posted).toBe(false);
		expect(await balanceOf('58')).toBe(0);
		expect(await balanceOf('512101')).toBe(50000);
	});

	it('splits a loan instalment and can reverse it', async () => {
		const { id } = await lineOf('E1');
		await expect(bank.classify(id, [{ accountCode: '164', amountCents: 1 }])).rejects.toThrow(
			'répartition'
		);
		await bank.classify(id, [
			{ accountCode: '164', amountCents: 10000 },
			{ accountCode: '6611', amountCents: 2000 }
		]);
		expect(await balanceOf('164')).toBe(10000);
		expect(await balanceOf('6611')).toBe(2000);
		await expect(bank.ignore(id)).rejects.toThrow('déjà traitée');
		await bank.undo(id);
		expect(await balanceOf('164')).toBe(0);
	});

	it('filters operations by words of the label', async () => {
		const line = await lineOf('E1');
		const words = line.label.toLowerCase().split(' ').reverse().join('  ');
		const found = await bank.listTransactions({ search: words });
		expect(found.map((l) => l.id)).toContain(line.id);
		expect(await bank.listTransactions({ search: `${words} introuvable` })).toEqual([]);
	});

	it('filters operations by state', async () => {
		const count = async (state: 'a-traiter' | 'rapprochee' | 'classee' | 'ignoree') =>
			(await bank.listTransactions({ state })).length;
		await bank.ignore((await lineOf('E1')).id);
		expect(await count('ignoree')).toBe(1);
		const total = (await bank.listTransactions()).length;
		const parts = await Promise.all(
			(['a-traiter', 'rapprochee', 'classee', 'ignoree'] as const).map(count)
		);
		expect(parts.reduce((sum, n) => sum + n, 0)).toBe(total);
	});

	it('refuses incomplete rules', async () => {
		await expect(
			bank.saveRule({ pattern: 'ab', categoryId: fuel, accountCode: '' })
		).rejects.toThrow('3 caractères');
		await expect(
			bank.saveRule({ pattern: 'abc', categoryId: null, accountCode: '999999' })
		).rejects.toThrow('n’existe pas');
	});
});
