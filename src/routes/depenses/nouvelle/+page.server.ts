import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { z } from 'zod';
import { action, files, parse, pastDate, paymentMethod, text } from '#lib/server/forms';
import { readPurchase } from '#lib/server/purchase-form';
import { purchaseOptions } from '#lib/server/purchase-page';
import { attach } from '#lib/server/services/attachments';
import { createPurchase, findDuplicate } from '#lib/server/services/purchases';

export const load = () => purchaseOptions();

export const actions = {
	default: action(async (data, { cookies }) => {
		const { paid } = parse({ paid: z.enum(['yes', 'no'], 'Indiquez si elle est payée.') }, data);
		const payment =
			paid === 'yes'
				? parse({ paymentDate: pastDate, paymentMethod, paymentReference: text }, data)
				: undefined;
		const input = await readPurchase(data);
		const twin = await findDuplicate(input);
		const purchase = await createPurchase(input, payment);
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
		redirect(303, `/depenses/${purchase.id}${rejected ? '/justificatifs?fichier-refuse' : ''}`);
	})
};
