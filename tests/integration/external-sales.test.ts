import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let contactId: number;
let categoryId: number;
let accountId: number;

const sale = (externalRef: string | null) =>
	db().salesDocument.create({
		data: {
			kind: 'INVOICE',
			status: 'PAID',
			contactId,
			categoryId,
			subject: 'Stage',
			issueDate: '2027-01-10',
			dueDate: '2027-01-10',
			totalCents: 17500,
			externalSystem: 'shop',
			externalRef,
			externalInvoiceRefs: 'F-1,F-2',
			lines: {
				create: [
					{
						position: 1,
						designation: 'Stage',
						quantityHundredths: 100,
						unit: 'unité',
						unitPriceCents: 16000,
						serviceStart: '2027-04-20',
						accountCode: '706',
						productType: 'course'
					},
					{
						position: 2,
						designation: 'Carte membre',
						quantityHundredths: 100,
						unit: 'unité',
						unitPriceCents: 1500
					}
				]
			}
		}
	});

beforeAll(async () => {
	context = await freshDatabase();
	contactId = (
		await saveContact({
			name: 'Client de démonstration',
			kind: 'CLIENT',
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
	categoryId = (await db().category.findFirstOrThrow({ where: { kind: 'INCOME' } })).id;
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
afterAll(() => context.dispose());

describe('sales from an outside tool', () => {
	it('keeps the order reference, its invoices and the start of each service', async () => {
		const document = await sale('C-1');
		const lines = await db().salesLine.findMany({
			where: { documentId: document.id },
			orderBy: { position: 'asc' }
		});
		expect(document.externalInvoiceRefs).toBe('F-1,F-2');
		expect(lines.map((line) => line.serviceStart)).toEqual(['2027-04-20', '']);
	});

	it('refuses the same order twice for one tool, not for local documents', async () => {
		await expect(sale('C-1')).rejects.toThrow();
		await db().salesDocument.create({
			data: {
				kind: 'QUOTE',
				contactId,
				categoryId,
				subject: 'Devis A',
				issueDate: '2027-01-11',
				dueDate: '2027-02-11'
			}
		});
		await db().salesDocument.create({
			data: {
				kind: 'QUOTE',
				contactId,
				categoryId,
				subject: 'Devis B',
				issueDate: '2027-01-12',
				dueDate: '2027-02-12'
			}
		});
	});

	it('links several payments to one bank line', async () => {
		const document = await sale('C-2');
		const line = await db().bankTransaction.create({
			data: { accountId, fitid: 'R1', date: '2027-01-12', amountCents: 17500, label: 'REMISE CB' }
		});
		await db().salesPayment.createMany({
			data: [
				{ documentId: document.id, date: '2027-01-10', method: 'CARD', amountCents: 10000 },
				{
					documentId: document.id,
					date: '2027-01-11',
					method: 'HOLIDAY_VOUCHER',
					methodDetail: 'Connect',
					amountCents: 7500
				}
			]
		});
		await db().salesPayment.updateMany({
			where: { documentId: document.id },
			data: { transactionId: line.id, linkSource: 'AUTO' }
		});
		const linked = await db().salesPayment.aggregate({
			where: { transactionId: line.id },
			_sum: { amountCents: true },
			_count: true
		});
		expect(linked._count).toBe(2);
		expect(linked._sum.amountCents).toBe(line.amountCents);
	});

	it('refuses a payment imported twice', async () => {
		const data = {
			externalSystem: 'shop',
			externalKey: 'P-1',
			date: '2027-01-10',
			method: 'CASH' as const,
			amountCents: 500
		};
		await db().salesPayment.create({ data });
		await expect(db().salesPayment.create({ data })).rejects.toThrow();
	});
});
