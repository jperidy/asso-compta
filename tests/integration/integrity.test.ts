import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import * as purchases from '#lib/server/services/purchases';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let supplier: number;
let client: number;
let fuel: number;
let income: number;

const person = (name: string, kind: 'SUPPLIER' | 'CLIENT') =>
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
	});

beforeAll(async () => {
	context = await freshDatabase();
	supplier = (await person('Station secrète', 'SUPPLIER')).id;
	client = (await person('École confidentielle', 'CLIENT')).id;
	fuel = (await category('Carburant')).id;
	income = (await category('Prestations de services')).id;
});
afterAll(() => context.dispose());

const codes = async () => (await integrityReport()).findings.map((f) => f.code);

describe('data check', () => {
	it('finds nothing wrong after ordinary work', async () => {
		const bought = await purchases.createPurchase({
			contactId: supplier,
			claimantName: '',
			label: 'Essence',
			supplierRef: '',
			invoiceDate: '2027-03-01',
			dueDate: null,
			amountCents: 10000,
			categoryId: fuel,
			needsReview: false
		});
		await purchases.payPurchase(bought.id, {
			paymentDate: '2027-03-05',
			paymentMethod: 'TRANSFER'
		});
		const quote = await sales.createDraft('INVOICE', {
			contactId: client,
			categoryId: income,
			subject: 'Journée voile',
			issueDate: '2027-04-01',
			dueDate: null,
			activityStart: '',
			activityEnd: '',
			location: '',
			participants: 10,
			minParticipants: 8,
			discountBasisPoints: 0,
			notes: '',
			lines: [
				{
					designation: 'Initiation',
					quantityHundredths: 1000,
					unit: 'participant',
					unitPriceCents: 2000
				}
			]
		});
		await sales.issue(quote.id);
		const doubled = await purchases.createPurchase({
			contactId: supplier,
			claimantName: '',
			label: 'Essence en double',
			supplierRef: '',
			invoiceDate: '2027-03-02',
			dueDate: null,
			amountCents: 4000,
			categoryId: fuel,
			needsReview: false
		});
		await purchases.payPurchase(doubled.id, {
			paymentDate: '2027-03-06',
			paymentMethod: 'TRANSFER'
		});
		await purchases.cancelPurchase(doubled.id);
		expect(await codes()).toEqual([]);
		expect((await integrityReport()).text).toContain('Aucune anomalie');
	});

	it('detects an unbalanced entry and an unpaid state that the ledger does not follow', async () => {
		const line = await db().journalLine.findFirstOrThrow({ where: { accountCode: '401' } });
		await db().journalLine.update({ where: { id: line.id }, data: { creditCents: 1 } });
		const found = await codes();
		expect(found).toContain('entry-unbalanced');
		expect(found).toContain('purchase-ledger');
	});

	it('detects a gap in the entry numbering and an unknown account', async () => {
		await db().journalLine.update({
			where: { id: (await db().journalLine.findFirstOrThrow()).id },
			data: { accountCode: '999999' }
		});
		const entry = await db().journalEntry.findFirstOrThrow({ orderBy: { number: 'desc' } });
		await db().journalEntry.update({ where: { id: entry.id }, data: { number: entry.number + 3 } });
		const found = await codes();
		expect(found).toContain('unknown-account');
		expect(found).toContain('entry-numbering');
	});

	it('writes a report without any name or label', async () => {
		const { text } = await integrityReport('Bonjour');
		expect(text).toContain('Message de l’utilisateur');
		expect(text).toContain('Bonjour');
		for (const secret of ['Station secrète', 'École confidentielle', 'Essence', 'Journée voile']) {
			expect(text).not.toContain(secret);
		}
	});
});
