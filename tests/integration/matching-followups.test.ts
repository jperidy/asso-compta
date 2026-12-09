import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import * as agreements from '#lib/server/services/agreements';
import * as bank from '#lib/server/services/bank';
import * as budget from '#lib/server/services/budget';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let accountId: number;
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

const expense = (amountCents: number, supplierRef = '', invoiceDate = '2027-03-01') =>
	purchases
		.createPurchase({
			contactId: supplier,
			claimantName: '',
			label: 'Fournitures',
			supplierRef,
			invoiceDate,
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
	await sales.issue(draft.id);
	return draft.id;
};

let fitid = 0;
const line = (date: string, amountCents: number, label: string) =>
	db().bankTransaction.create({
		data: { accountId, fitid: `F${++fitid}`, date, amountCents, label }
	});

beforeAll(async () => {
	context = await freshDatabase();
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
	supplier = await contact('Chantier naval', 'SUPPLIER');
	customer = await contact('Club voisin', 'CLIENT');
	fuel = (await category('Carburant')).id;
	services = (
		await category((await db().category.findFirstOrThrow({ where: { kind: 'INCOME' } })).label)
	).id;
});
afterAll(() => context.dispose());

describe('supplier aliases', () => {
	it('learns the wording of a manual match and then recognises it', async () => {
		const first = await expense(4200);
		const bankLine = await line('2027-03-05', -4200, 'PRLV SEPA CNV 99812 REF 7');
		expect(await bank.obvious()).toEqual([]);
		await bank.reconcile(bankLine.id, [`purchase:${first}`], true, false, true);
		const aliases = await db().supplierAlias.findMany({ where: { contactId: supplier } });
		expect(aliases).toHaveLength(1);

		const second = await expense(5100);
		const next = await line('2027-04-02', -5100, 'PRLV SEPA CNV 99812 REF 8');
		const found = await bank.obvious();
		expect(found).toEqual([{ lineId: next.id, key: `purchase:${second}` }]);
		await bank.reconcile(next.id, [`purchase:${second}`]);
	});
});

describe('bulk acceptance with a threshold', () => {
	it('accepts the best near-amount proposal only when the score is high enough', async () => {
		const id = await expense(10000, 'FAC-2027-0042');
		const near = await line('2027-03-10', -10005, 'VIR CHANTIER NAVAL FAC-2027-0042');
		expect(await bank.obvious()).toEqual([]);
		expect(await bank.obvious(100000)).toEqual([]);
		expect(await bank.obvious(80)).toEqual([{ lineId: near.id, key: `purchase:${id}` }]);
		expect(await bank.reconcileObvious(80)).toBe(1);
	});
});

describe('reconciling from the sales invoice', () => {
	it('offers credit lines of the amount and links a payment', async () => {
		const id = await invoice(25000);
		const credit = await line('2027-03-20', 25000, 'VIR CLUB VOISIN');
		await line('2027-03-21', -25000, 'PRLV AUTRE');
		const sale = await sales.getSale(id);
		const view = await bank.operationsForSale({
			id,
			totalCents: sale!.totalCents,
			issueDate: sale!.issueDate ?? '',
			number: sale!.number ?? '',
			contact: sale!.contact
		});
		expect(view.open.map((l) => l.id)).toEqual([credit.id]);
		await bank.reconcile(credit.id, [`sale:${id}`], true, false, true);
		expect((await sales.getSale(id))!.status).toBe('PAID');
	});
});

describe('duplicate expenses', () => {
	it('finds an earlier expense and reports the pair in the integrity check', async () => {
		const first = await expense(7777, 'DUP-1');
		const twin = await purchases.findDuplicate({
			contactId: supplier,
			amountCents: 7777,
			invoiceDate: '2027-03-01',
			supplierRef: 'DUP-1'
		});
		expect(twin?.id).toBe(first);
		expect(
			await purchases.findDuplicate({
				contactId: supplier,
				amountCents: 7777,
				invoiceDate: '2027-03-01',
				supplierRef: 'DUP-2'
			})
		).toBeNull();
		const second = await expense(7777, 'DUP-1');
		const report = await integrityReport();
		expect(report.findings.find((f) => f.code === 'purchase-duplicate')?.refs).toContain(
			`dépenses ${first}, ${second}`
		);
	});
});

describe('agreements tied to a budget funder', () => {
	it('attaches the transfers the funder is recognised in', async () => {
		const funder = await budget.saveFunder({ name: 'Mairie', patterns: 'commune de test' });
		const found = await db().funder.findFirstOrThrow({ where: { name: 'Mairie' } });
		void funder;
		const agreement = await agreements.createAgreement({
			reference: 'F-1',
			title: 'Subvention',
			kind: 'SUBSIDY',
			incoming: true,
			contactId: null,
			funderId: found.id,
			signedDate: '',
			startDate: '2027-01-01',
			endDate: '2027-12-31',
			reportDueDate: '',
			amountCents: 100000,
			notes: ''
		});
		const inside = await line('2027-06-01', 60000, 'VIR COMMUNE DE TEST SUBV');
		await line('2025-06-01', 60000, 'VIR COMMUNE DE TEST ANCIEN');
		await line('2027-06-02', 5000, 'VIR AUTRE');
		expect(await agreements.attachRecognised(agreement.id)).toBe(1);
		const tied = await db().bankTransaction.findUniqueOrThrow({ where: { id: inside.id } });
		expect(tied.agreementId).toBe(agreement.id);
		expect(await agreements.attachRecognised(agreement.id)).toBe(0);
	});
});

describe('backup', () => {
	it('restores the new tables', async () => {
		const count = async () => [
			await db().supplierAlias.count(),
			await db().agreement.count(),
			await db().funder.count(),
			await db().invoicePayment.count(),
			await db().bankMatch.count(),
			await db().cashCount.count(),
			await db().bankTransaction.count({ where: { agreementId: { not: null } } })
		];
		const before = await count();
		expect(before.every((n) => n > 0 || n === 0)).toBe(true);
		const name = await createBackup();
		await restoreBackup(await readBackup(name));
		expect(await count()).toEqual(before);
		expect(before[0]).toBeGreaterThan(0);
		expect(before[1]).toBeGreaterThan(0);
	});
});
