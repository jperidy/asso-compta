import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import { saveContact } from '#lib/server/services/directory';
import {
	completeDraft,
	countDrafts,
	createDraft,
	deleteDraft,
	getDraft,
	listDrafts,
	refuseDraft,
	submitDraft
} from '#lib/server/services/drafts';
import { createPurchase } from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

const pdf = () => new File([Buffer.from('%PDF-1.4 test')], 'facture.pdf');

beforeAll(async () => {
	context = await freshDatabase();
});

afterAll(() => context.dispose());

describe('expense drafts', () => {
	it('refuses a draft with neither label nor supplier', async () => {
		await expect(createDraft({ label: ' ', supplier: '', amountCents: 0 })).rejects.toThrow();
	});

	it('falls back to the supplier as label', async () => {
		const draft = await createDraft({ label: '', supplier: 'Quincaillerie', amountCents: 0 });
		expect(draft.label).toBe('Quincaillerie');
		await deleteDraft(draft.id);
	});

	it('keeps files, lists and counts drafts without posting anything', async () => {
		const draft = await createDraft({ label: 'Peinture', supplier: '', amountCents: 4500 });
		await attach({ draftId: draft.id }, pdf());
		expect(await countDrafts()).toBe(1);
		expect((await listDrafts())[0]?.attachments).toHaveLength(1);
		expect(await db().journalEntry.count()).toBe(0);
		await deleteDraft(draft.id);
	});

	it('moves the files to the expense and removes the draft', async () => {
		const draft = await createDraft({ label: 'Voile', supplier: '', amountCents: 9000 });
		await attach({ draftId: draft.id }, pdf());
		const supplier = (
			await saveContact({
				name: 'Voilerie',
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
		const purchase = await createPurchase({
			claimantName: '',
			label: 'Voile',
			supplierRef: '',
			invoiceDate: '2027-04-01',
			dueDate: null,
			needsReview: false,
			contactId: supplier,
			amountCents: 9000,
			categoryId: (await category('Carburant')).id
		});
		await db().$transaction((tx) => completeDraft(tx, draft.id, purchase.id));
		expect(await getDraft(draft.id)).toBeNull();
		expect(await db().attachment.count({ where: { purchaseId: purchase.id } })).toBe(1);
	});

	it('walks a claim through submission, refusal and a second submission', async () => {
		const draft = await createDraft({
			label: 'Péage',
			supplier: 'Note de frais',
			amountCents: 1200
		});
		await expect(refuseDraft(draft.id, 'non')).rejects.toThrow();
		await submitDraft(draft.id);
		await expect(refuseDraft(draft.id, ' ')).rejects.toThrow();
		await refuseDraft(draft.id, 'Ticket illisible');
		expect((await getDraft(draft.id))?.refusalReason).toBe('Ticket illisible');
		await submitDraft(draft.id);
		const again = await getDraft(draft.id);
		expect(again?.status).toBe('SUBMITTED');
		expect(again?.refusalReason).toBe('');
		await expect(submitDraft(draft.id)).rejects.toThrow();
	});
});
