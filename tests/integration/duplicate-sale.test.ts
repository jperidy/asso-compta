import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { inviteByLink, tokenUser } from '#lib/server/services/users';
import * as sales from '#lib/server/services/sales';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let client: number;
let income: number;

beforeAll(async () => {
	context = await freshDatabase();
	client = (
		await saveContact({
			name: 'Ecole',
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
	income = (await category('Prestations de services')).id;
});
afterAll(() => context.dispose());

const draftOf = (kind: 'QUOTE' | 'INVOICE') =>
	sales.createDraft(kind, {
		contactId: client,
		categoryId: income,
		subject: 'Stage de printemps',
		issueDate: '2026-03-01',
		dueDate: null,
		activityStart: '',
		activityEnd: '',
		location: '',
		participants: 10,
		minParticipants: null,
		discountBasisPoints: 500,
		notes: 'À régler au club',
		lines: [
			{ designation: 'Stage', quantityHundredths: 1000, unit: 'participant', unitPriceCents: 2200 }
		]
	});

describe('duplicating a sales document', () => {
	it('makes a new draft with the same client, lines and conditions, dated today', async () => {
		const original = await draftOf('INVOICE');
		await sales.issue(original.id);
		const copy = await sales.duplicateSale(original.id);
		const stored = await db().salesDocument.findUniqueOrThrow({
			where: { id: copy.id },
			include: { lines: true }
		});
		expect(stored).toMatchObject({
			kind: 'INVOICE',
			status: 'DRAFT',
			number: null,
			contactId: client,
			subject: 'Stage de printemps',
			discountBasisPoints: 500,
			notes: 'À régler au club',
			sourceId: null,
			totalCents: original.totalCents
		});
		expect(stored.issueDate).not.toBe('2026-03-01');
		expect(stored.lines).toHaveLength(1);
		expect(stored.lines[0]).toMatchObject({ designation: 'Stage', unitPriceCents: 2200 });
	});

	it('keeps a quote a quote and leaves the original untouched', async () => {
		const original = await draftOf('QUOTE');
		await sales.issue(original.id);
		const copy = await sales.duplicateSale(original.id);
		expect(copy.kind).toBe('QUOTE');
		const after = await db().salesDocument.findUniqueOrThrow({ where: { id: original.id } });
		expect(after.status).toBe('ISSUED');
	});

	it('refuses a credit note', async () => {
		const invoice = await draftOf('INVOICE');
		await sales.issue(invoice.id);
		const creditNote = await sales.cancelInvoice(invoice.id);
		await expect(sales.duplicateSale(creditNote.id)).rejects.toThrow('se duplique');
	});
});

describe('inviting without a mail server', () => {
	it('creates the account and gives a link that lets the person choose a password', async () => {
		const link = await inviteByLink(
			{ name: 'Camille', email: 'Camille@Example.org', access: {} },
			'https://compta.test'
		);
		const token = link.split('/mot-de-passe/')[1]!;
		expect(link.startsWith('https://compta.test/mot-de-passe/')).toBe(true);
		expect(await tokenUser(token)).toMatchObject({ name: 'Camille', email: 'camille@example.org' });
	});

	it('refuses an address already in use', async () => {
		await expect(
			inviteByLink(
				{ name: 'Autre', email: 'camille@example.org', access: {} },
				'https://compta.test'
			)
		).rejects.toThrow('déjà utilisée');
	});
});
