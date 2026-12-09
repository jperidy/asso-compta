import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { toFec } from '#lib/domain/fec';
import { accountantArchive, ledgerRows } from '#lib/server/exports/accounting';
import { cashCsv } from '#lib/server/exports/cash';
import * as bank from '#lib/server/services/bank';
import * as cash from '#lib/server/services/cash';
import { looksLikeCash } from '#lib/server/services/cash';
import * as operations from '#lib/server/services/operations';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let customer: number;
let fuel: number;
let services: number;

const contact = (name: string, kind: 'SUPPLIER' | 'CLIENT') =>
	saveContact({
		name,
		kind,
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
	}).then((c) => c.id);

const expense = (amountCents: number, label = 'Essence') =>
	purchases
		.createPurchase({
			contactId: supplier,
			claimantName: '',
			label,
			supplierRef: '',
			invoiceDate: '2027-03-01',
			dueDate: null,
			amountCents,
			categoryId: fuel,
			needsReview: false
		})
		.then((p) => p.id);

const invoice = async (unitPriceCents: number) => {
	const draft = await sales.createDraft('INVOICE', {
		contactId: customer,
		categoryId: services,
		subject: 'Stage',
		issueDate: '2027-03-01',
		dueDate: null,
		activityStart: '',
		activityEnd: '',
		location: '',
		participants: null,
		minParticipants: null,
		discountBasisPoints: 0,
		notes: '',
		lines: [{ designation: 'Stage', quantityHundredths: 100, unit: 'u', unitPriceCents }]
	});
	return (await sales.issue(draft.id), draft.id);
};

const purchase = (id: number) => db().purchase.findUniqueOrThrow({ where: { id } });

const balance = async () => (await cash.cashBook()).balanceCents;

beforeAll(async () => {
	context = await freshDatabase();
	supplier = await contact('Chantier naval', 'SUPPLIER');
	customer = await contact('Club voisin', 'CLIENT');
	fuel = (await category('Carburant')).id;
	services = (await db().category.findFirstOrThrow({ where: { kind: 'INCOME' } })).id;
});
afterAll(() => context.dispose());

describe('the cash book', () => {
	it('follows cash payments, waiting cash and transfers to the bank', async () => {
		const sale = await invoice(10000);
		await sales.payInvoice(sale, {
			paymentDate: '2027-03-05',
			paymentMethod: 'CASH',
			amountCents: 3000
		});
		expect(await balance()).toBe(3000);

		await operations.recordPendingCash(
			{ date: '2027-03-06', label: 'Espèces d’un parent', amountCents: 2000, method: 'CASH' },
			'in'
		);
		let book = await cash.cashBook();
		expect(book.balanceCents).toBe(5000);
		expect(book.pending.map((m) => m.kind)).toEqual(['pendingIn']);
		const waiting = book.pending[0]!.sourceId;
		await expect(cash.allocatePending(waiting, { type: 'purchase', id: 1 })).rejects.toThrow(
			'facture client'
		);
		await cash.allocatePending(waiting, { type: 'sale', id: sale });
		book = await cash.cashBook();
		expect(book.balanceCents).toBe(5000);
		expect(book.pending).toHaveLength(0);
		const paid = await db().invoicePayment.findMany({ where: { salesDocumentId: sale } });
		expect(paid.map((p) => [p.amountCents, p.method])).toEqual([
			[3000, 'CASH'],
			[2000, 'CASH']
		]);

		const bill = await expense(1500, 'Peinture');
		await operations.recordPendingCash(
			{ date: '2027-03-07', label: 'Remboursement de frais', amountCents: 1500, method: 'CASH' },
			'out'
		);
		expect(await balance()).toBe(3500);
		const out = (await cash.cashBook()).pending[0]!;
		expect(out.kind).toBe('pendingOut');
		await cash.allocatePending(out.sourceId, { type: 'purchase', id: bill });
		expect((await purchase(bill)).paymentDate).toBe('2027-03-07');
		expect(await balance()).toBe(3500);

		await operations.recordCashDeposit({
			date: '2027-03-08',
			label: 'Versement des espèces',
			amountCents: 2500,
			method: 'CASH'
		});
		expect(await balance()).toBe(1000);
		expect((await integrityReport()).text).toContain('Aucune anomalie');
	});

	it('posts the gap of a count, asks for its explanation and can cancel it', async () => {
		const same = await cash.countCash({ date: '2027-03-09', countedCents: 1000, note: '' });
		expect(same.expectedCents).toBe(1000);
		expect(await db().journalEntry.count({ where: { sourceType: 'CASHCOUNT' } })).toBe(0);

		const short = await cash.countCash({ date: '2027-03-10', countedCents: 700, note: '' });
		expect(await balance()).toBe(700);
		expect(await db().journalLine.count({ where: { accountCode: '658', debitCents: 300 } })).toBe(
			1
		);
		let book = await cash.cashBook();
		expect(book.counts.find((c) => c.id === short.id)).toMatchObject({
			gapCents: -300,
			needsNote: true
		});
		await cash.explainCount(short.id, 'Monnaie rendue en trop');
		expect((await cash.cashBook()).counts.find((c) => c.id === short.id)?.needsNote).toBe(false);

		const over = await cash.countCash({ date: '2027-03-11', countedCents: 900, note: '' });
		expect(await db().journalLine.count({ where: { accountCode: '758', creditCents: 200 } })).toBe(
			1
		);
		await cash.cancelCount(over.id);
		book = await cash.cashBook();
		expect(book.balanceCents).toBe(700);
		expect(book.counts.some((c) => c.id === over.id)).toBe(false);
		await expect(cash.cancelCount(over.id)).rejects.toThrow('déjà annulé');
		expect((await integrityReport()).text).toContain('Aucune anomalie');
	});

	it('warns about a negative cash account and about cash waiting for too long', async () => {
		const found = async () => (await integrityReport()).findings.map((f) => f.code);
		expect(await found()).not.toContain('cash-negative');
		await operations.recordPendingCash(
			{ date: '2026-01-05', label: 'Espèces sans suite', amountCents: 100, method: 'CASH' },
			'in'
		);
		expect(await found()).toContain('cash-waiting');
		await operations.recordPendingCash(
			{ date: '2026-01-04', label: 'Sortie sans entrée', amountCents: 500000, method: 'CASH' },
			'out'
		);
		expect(await found()).toContain('cash-negative');
	});

	it('reaches the accountant: FEC, cash book and archive', async () => {
		const year = await db().fiscalYear.findFirstOrThrow({
			where: { startDate: { lte: '2027-03-10' } },
			orderBy: { startDate: 'desc' }
		});
		const rows = await ledgerRows(year.id);
		const fec = toFec(rows);
		expect(rows.some((r) => r.journal === 'CA' && r.accountCode === '53')).toBe(true);
		expect(fec).toContain('CC-00002');
		const csv = await cashCsv(year.startDate, year.endDate);
		expect(csv).toContain('Écart de comptage');
		expect(csv).toContain('Facture encaissée');
		const { content } = await accountantArchive(year.id);
		expect(Buffer.from(content).includes(Buffer.from('livre-de-caisse.csv'))).toBe(true);
	});

	it('identifies deposits of cash on the bank statement, by hand then by a rule', async () => {
		const account = await db().bankAccount.create({
			data: {
				bankId: '1',
				branchId: '1',
				number: '1',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2027-03-01',
				knownSince: '2027-01-01'
			}
		});
		const make = (fitid: string, date: string, amountCents: number, label: string) =>
			db().bankTransaction.create({
				data: { accountId: account.id, fitid, date, amountCents, label }
			});
		const first = await make('V1', '2027-04-02', 20000, 'VERST DEPOT AUTOMATE 02/04');
		await make('V2', '2027-04-09', 15000, 'VERST DEPOT AUTOMATE 09/04');
		const before = await cash.cashBook();
		expect(before.cashLike.map((l) => l.label)).toContain('VERST DEPOT AUTOMATE 02/04');

		await bank.classify(first.id, [{ accountCode: '53', amountCents: 20000 }]);
		await bank.saveRule({
			pattern: 'VERST DEPOT AUTOMATE',
			categoryId: null,
			accountCode: '53',
			budgetLineId: null
		});
		expect(await bank.applyRules()).toBe(1);

		const after = await cash.cashBook();
		expect(after.cashLike.map((l) => l.label)).not.toContain('VERST DEPOT AUTOMATE 09/04');
		expect(after.balanceCents).toBe(before.balanceCents - 35000);
		expect(
			after.movements.filter((m) => m.sourceType === 'BANK' && m.kind === 'deposit')
		).toHaveLength(2);
		expect(looksLikeCash('RETRAIT DAB PARIS')).toBe(true);
		expect(looksLikeCash('PRLV ASSURANCE')).toBe(false);
	});
});
