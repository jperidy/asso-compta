import { error, redirect } from '@sveltejs/kit';
import { action } from '#lib/server/forms';
import { readSale, readSaleDetails, saleOptions } from '#lib/server/sale-form';
import { deleteDraft, getSale, updateDraft, updateDraftDetails } from '#lib/server/services/sales';

export const load = async ({ params }) => {
	const sale = await getSale(Number(params.id));
	if (!sale || sale.status !== 'DRAFT') error(404, 'Brouillon introuvable.');
	return { sale, ...(await saleOptions()) };
};

export const actions = {
	save: action(async (data, { params }) => {
		const sale = await getSale(Number(params.id));
		if (sale?.kind === 'QUOTE') {
			await updateDraftDetails(Number(params.id), await readSaleDetails(data));
		} else {
			await updateDraft(Number(params.id), await readSale(data));
		}
		redirect(303, `/ventes/${params.id}`);
	}),
	delete: action(async (_, { params }) => {
		const sale = await getSale(Number(params.id));
		await deleteDraft(Number(params.id));
		redirect(303, `/ventes?type=${sale?.kind === 'QUOTE' ? 'devis' : 'factures'}`);
	})
};
