import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { z } from 'zod';
import {
	action,
	files,
	hundredths,
	id,
	optionalId,
	parse,
	pastDate,
	paymentMethod,
	text
} from '#lib/server/forms';
import { readPurchase } from '#lib/server/purchase-form';
import { purchaseOptions } from '#lib/server/purchase-page';
import { attach } from '#lib/server/services/attachments';
import { createPurchase, findDuplicate } from '#lib/server/services/purchases';
import { completeDraft, createDraft, deleteDraft, getDraft } from '#lib/server/services/drafts';
import { db } from '#lib/server/db';
import { today } from '#lib/domain/dates';
import { usualPaid } from '#lib/domain/payments';

const optionalAmount = z
	.string()
	.default('')
	.transform((value) => value || '0')
	.pipe(hundredths);

export const load = async ({ url }) => {
	const draft = await getDraft(Number(url.searchParams.get('brouillon')));
	const model = Number(url.searchParams.get('copie'))
		? await db().purchase.findUnique({ where: { id: Number(url.searchParams.get('copie')) } })
		: null;
	// What a repeated expense keeps: who, what, how much, which category. The date and the invoice number are new
	const copy = model
		? {
				contactId: model.contactId,
				claimantName: model.claimantName,
				label: model.label,
				supplierRef: '',
				invoiceDate: today(),
				dueDate: null,
				amountCents: model.amountCents,
				categoryId: model.categoryId,
				needsReview: false
			}
		: null;
	const recent = await db().purchase.findMany({
		where: { cancelledAt: null },
		select: { paymentDate: true },
		orderBy: { id: 'desc' },
		take: 20
	});
	return {
		...(await purchaseOptions()),
		draft,
		copy,
		usualPaid: usualPaid(recent.map((purchase) => purchase.paymentDate !== null))
	};
};

export const actions = {
	save: action(async (data, { cookies }) => {
		const { paid } = parse({ paid: z.enum(['yes', 'no'], 'Indiquez si elle est payée.') }, data);
		const payment =
			paid === 'yes'
				? parse({ paymentDate: pastDate, paymentMethod, paymentReference: text }, data)
				: undefined;
		const input = await readPurchase(data);
		const twin = await findDuplicate(input);
		const purchase = await createPurchase(input, payment);
		const { draftId } = parse({ draftId: optionalId }, data);
		if (draftId) await db().$transaction((tx) => completeDraft(tx, draftId, purchase.id));
		// The record exists from here on: a rejected file must not trigger a second creation
		let rejected = false;
		for (const file of files(data)) {
			await attach({ purchaseId: purchase.id }, file).catch(() => (rejected = true));
		}
		if (twin && !rejected) {
			redirectWith(
				cookies,
				`/depenses/${purchase.id}`,
				`Dépense enregistrée. Attention : la dépense ${twin.number} a le même fournisseur, le même montant et la même référence ou date : est-ce un doublon ?`
			);
		}
		if (rejected) redirect(303, `/depenses/${purchase.id}/justificatifs?fichier-refuse`);
		if (data.get('again')) {
			redirectWith(
				cookies,
				'/depenses/nouvelle',
				`Dépense ${purchase.number} enregistrée. Vous pouvez en saisir une autre.`
			);
		}
		redirectWith(cookies, `/depenses/${purchase.id}`, `Dépense ${purchase.number} enregistrée.`);
	}),
	draft: action(async (data, { cookies }) => {
		const input = parse(
			{
				label: text,
				newContact: text,
				claimantName: text,
				amount: optionalAmount,
				draftId: optionalId
			},
			data
		);
		const draft = await createDraft({
			label: input.label,
			supplier: input.claimantName ? `Note de frais ${input.claimantName}` : input.newContact,
			amountCents: input.amount
		});
		for (const file of files(data)) await attach({ draftId: draft.id }, file);
		if (input.draftId) {
			await db().attachment.updateMany({
				where: { draftId: input.draftId },
				data: { draftId: draft.id }
			});
			await deleteDraft(input.draftId);
		}
		redirectWith(cookies, '/depenses/brouillons', 'Brouillon enregistré.');
	}),
	discard: action(async (data, { cookies }) => {
		await deleteDraft(parse({ draftId: id }, data).draftId);
		redirectWith(cookies, '/depenses/brouillons', 'Brouillon supprimé.');
	})
};
