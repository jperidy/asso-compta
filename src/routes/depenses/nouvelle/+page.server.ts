import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { action, files, parse, pastDate, paymentMethod, text } from '#lib/server/forms';
import { readPurchase } from '#lib/server/purchase-form';
import { purchaseOptions } from '#lib/server/purchase-page';
import { attach } from '#lib/server/services/attachments';
import { createPurchase } from '#lib/server/services/purchases';

export const load = () => purchaseOptions();

export const actions = {
	default: action(async (data) => {
		const { paid } = parse({ paid: z.enum(['yes', 'no'], 'Indiquez si elle est payée.') }, data);
		const payment =
			paid === 'yes'
				? parse({ paymentDate: pastDate, paymentMethod, paymentReference: text }, data)
				: undefined;
		const purchase = await createPurchase(await readPurchase(data), payment);
		// The record exists from here on: a rejected file must not trigger a second creation
		let rejected = false;
		for (const file of files(data)) {
			await attach({ purchaseId: purchase.id }, file).catch(() => (rejected = true));
		}
		redirect(303, `/depenses/${purchase.id}${rejected ? '/justificatifs?fichier-refuse' : ''}`);
	})
};
