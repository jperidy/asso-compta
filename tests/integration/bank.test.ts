import { setNatureLines } from '#lib/server/services/natures';
import { bankCsv } from '#lib/server/exports/bank';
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

	it('is not held back by a paid bill of the same amount from months ago', async () => {
		const [line] = await bank.listTransactions({ state: 'a-traiter' });
		const old = await purchases.createPurchase(
			{
				contactId: supplier,
				claimantName: '',
				label: 'Ancien abonnement',
				supplierRef: '',
				invoiceDate: '2026-01-01',
				dueDate: null,
				amountCents: Math.abs(line!.amountCents),
				categoryId: fuel,
				needsReview: false
			},
			{ paymentDate: '2026-01-05', paymentMethod: 'DIRECT_DEBIT' }
		);
		await bank.saveRule({ pattern: line!.label, categoryId: fuel, accountCode: '' });
		const proposed = (await bank.ruleProposals()).map((p) => p.id);
		if (line!.amountCents < 0) expect(proposed).toContain(line!.id);
		await db().bankRule.deleteMany({ where: { pattern: line!.label } });
		await purchases.cancelPurchase(old.id);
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

	it('links an expense to its operation from the expense side', async () => {
		const [purchase] = await db().purchase.findMany({ where: { paymentDate: null } });
		const before = await bank.operationsFor(purchase!);
		expect(before.open.length).toBeGreaterThan(0);
		await bank.reconcile(before.open[0]!.id, [`purchase:${purchase!.id}`]);
		expect((await bank.operationsFor(purchase!)).linked.map((l) => l.id)).toEqual([
			before.open[0]!.id
		]);
		await bank.undo(before.open[0]!.id);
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

	it('previews a rule, then rebooks only the chosen operations', async () => {
		const { id } = await lineOf('E1');
		await bank.undo(id);
		await bank.classify(id, [{ accountCode: '6611', amountCents: 12000 }]);
		const input = {
			pattern: (await lineOf('E1')).label,
			categoryId: null,
			accountCode: '164',
			minCents: 0
		};
		const rules = await db().bankRule.count();
		const preview = await bank.previewRule(input);
		const found = preview.impacted.find((l) => l.id === id)!;
		expect(found).toMatchObject({ changes: true, manual: true, selected: false });
		expect(await db().bankRule.count()).toBe(rules);

		const entries = await db().journalEntry.count();
		expect(await bank.applyRule(input, undefined, [])).toEqual({ changed: 0, rebooked: 0 });
		expect(await db().journalEntry.count()).toBe(entries);
		expect(await bank.applyRule(input, undefined, [id])).toEqual({ changed: 1, rebooked: 1 });
		// The former entry is cancelled, a new one is posted
		expect(await db().journalEntry.count()).toBe(entries + 2);
		expect(await balanceOf('6611')).toBe(0);
		expect(await balanceOf('164')).toBe(12000);
		await bank.undo(id);
		expect(await balanceOf('164')).toBe(0);
	});

	it('exports the operations with their classification', async () => {
		const csv = await bankCsv({});
		const rows = csv.trim().split('\r\n');
		expect(rows).toHaveLength((await bank.listTransactions()).length + 1);
		expect(rows[0]).toContain('Poste de budget');
		expect(csv).toContain('À traiter');
	});

	it('gives an operation the budget line of its nature, unless chosen by hand', async () => {
		const { id } = await lineOf('E1');
		const line = await db().budgetLine.create({
			data: { name: 'Banque', section: '', position: 0, role: 'EXTERNAL_COST' }
		});
		await db().bankTransaction.update({
			where: { id },
			data: { budgetLineId: null, budgetSource: '' }
		});
		await setNatureLines(new Map([['6611', line.id]]));
		await bank.classify(id, [{ accountCode: '6611', amountCents: 12000 }]);
		expect(await lineOf('E1')).toMatchObject({ budgetLineId: line.id, budgetSource: 'NATURE' });
		await bank.undo(id);
		await bank.setBudgetLine(id, null);
		await bank.classify(id, [{ accountCode: '6611', amountCents: 12000 }]);
		expect((await lineOf('E1')).budgetLineId).toBeNull();
		await bank.undo(id);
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

describe('payments that differ from their invoice', () => {
	const make = async (amountCents: number, label: string) =>
		(
			await purchases.createPurchase({
				contactId: supplier,
				claimantName: '',
				label,
				supplierRef: '',
				invoiceDate: '2027-04-01',
				dueDate: null,
				amountCents,
				categoryId: fuel,
				needsReview: false
			})
		).id;

	beforeAll(async () => {
		await bank.importStatements(
			parseOfx(
				statement({
					start: '20270401',
					end: '20270430',
					balance: '1000.00',
					lines: [
						['G1', '20270405', '-100.05', 'CB STATION DU PORT'],
						['G2', '20270406', '-140.00', 'PRLV STATION DU PORT'],
						['G3', '20270407', '-50.00', 'VIR STATION DU PORT']
					]
				})
			)
		);
	});

	it('books the few cents of difference apart and cancels them with the payment', async () => {
		const invoice = await make(10014, 'Essence avril');
		const { id } = await lineOf('G1');
		await bank.reconcile(id, [`purchase:${invoice}`]);
		expect(await balanceOf('758')).toBe(-9);
		expect((await lineOf('G1')).posted).toBe(true);
		await bank.undo(id);
		expect(await balanceOf('758')).toBe(0);
		expect((await purchases.getPurchase(invoice))?.paymentDate).toBeNull();
	});

	it('refuses a difference above the tolerance', async () => {
		const invoice = await make(10500, 'Essence tardive');
		await expect(bank.reconcile((await lineOf('G1')).id, [`purchase:${invoice}`])).rejects.toThrow(
			'total'
		);
	});

	it('pays several invoices with one operation', async () => {
		const first = await make(10000, 'Essence 1');
		const second = await make(4000, 'Essence 2');
		const { id } = await lineOf('G2');
		await bank.reconcile(id, [`purchase:${first}`, `purchase:${second}`]);
		expect((await purchases.getPurchase(second))?.paymentDate).toBe('2027-04-06');
		await bank.undo(id);
	});

	it('replaces a booking made without invoice', async () => {
		const invoice = await make(5000, 'Essence 3');
		const { id } = await lineOf('G3');
		await bank.classify(id, [{ accountCode: '606', amountCents: 5000 }]);
		await expect(bank.reconcile(id, [`purchase:${invoice}`])).rejects.toThrow('déjà traitée');
		await bank.reconcile(id, [`purchase:${invoice}`], true);
		expect((await purchases.getPurchase(invoice))?.paymentDate).toBe('2027-04-07');
		expect((await lineOf('G3')).posted).toBe(false);
	});
	it('books no difference for imported history or an invoice already paid', async () => {
		const { accountId } = await lineOf('G1');
		const add = (fitid: string, date: string, amountCents: number, archived: boolean) =>
			db().bankTransaction.create({
				data: { accountId, fitid, date, amountCents, label: 'CB STATION DU PORT', archived }
			});
		const gaps = () =>
			db().journalEntry.count({ where: { sourceType: 'BANK', label: { startsWith: 'Écart' } } });
		const start = await gaps();
		const old = await add('H1', '2027-03-01', -10005, true);
		const history = await make(10000, 'Essence d’hiver');
		await bank.reconcile(old.id, [`purchase:${history}`]);
		expect(await balanceOf('758')).toBe(0);
		expect((await lineOf('H1')).posted).toBe(false);
		expect(await gaps()).toBe(start);

		const paid = await make(10000, 'Essence déjà réglée');
		await purchases.payPurchase(paid, { paymentDate: '2027-04-08', paymentMethod: 'CARD' });
		const later = await add('H2', '2027-04-08', -10005, false);
		await bank.reconcile(later.id, [`purchase:${paid}`]);
		expect(await gaps()).toBe(start);
		expect(await balanceOf('758')).toBe(0);
		expect((await lineOf('H2')).posted).toBe(false);
	});

	it('does not undo a transfer or a loan booking to replace it with an invoice', async () => {
		await db().account.upsert({
			where: { code: '580' },
			create: { code: '580', label: 'Virements internes' },
			update: {}
		});
		const { accountId } = await lineOf('G1');
		const transfer = await db().bankTransaction.create({
			data: { accountId, fitid: 'ZT1', date: '2027-04-09', amountCents: -7000, label: 'VIR COMPTE' }
		});
		await bank.classify(transfer.id, [{ accountCode: '580', amountCents: 7000 }]);
		const invoice = await make(7000, 'Essence 4');
		await expect(bank.reconcile(transfer.id, [`purchase:${invoice}`], true)).rejects.toThrow(
			/virement/
		);
		expect((await lineOf('ZT1')).posted).toBe(true);
		expect(await balanceOf('580')).toBe(7000);
	});
});

describe('csv import', () => {
	it('imports once into a chosen account and keeps its balance unless given', async () => {
		const { parseBankCsv } = await import('#lib/domain/bank-csv');
		const { importCsvLines } = await import('#lib/server/services/bank');
		const account = await db().bankAccount.findFirstOrThrow();
		const lines = parseBankCsv('Date;Libellé;Montant\n2027-09-02;VIREMENT CSV;42,00');
		expect((await importCsvLines(account.id, lines, null)).created).toBe(1);
		expect((await importCsvLines(account.id, lines, null)).skipped).toBe(1);
		const after = await db().bankAccount.findUniqueOrThrow({ where: { id: account.id } });
		expect(after.balanceCents).toBe(account.balanceCents);
		await importCsvLines(account.id, parseBankCsv('Date;Libellé;Montant\n2027-09-03;AUTRE;1,00'), {
			balanceCents: 99900
		});
		expect(
			(await db().bankAccount.findUniqueOrThrow({ where: { id: account.id } })).balanceCents
		).toBe(99900);
	});
});
