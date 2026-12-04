import { error, redirect } from '@sveltejs/kit';
import { costingData, saveSubmittedCosting } from '#lib/server/costing-page';
import { action } from '#lib/server/forms';
import { readSale, saleOptions } from '#lib/server/sale-form';
import { getSale, updateDraft } from '#lib/server/services/sales';

export const load = async ({ params, locals }) => {
	const sale = await getSale(Number(params.id));
	if (!sale || sale.status !== 'DRAFT') error(404, 'Brouillon introuvable.');
	const costing = locals.user?.role === 'ADMIN' ? await costingData(sale.id) : null;
	return { sale, costing, ...(await saleOptions()) };
};

export const actions = {
	default: action(async (data, { params, locals }) => {
		await updateDraft(Number(params.id), await readSale(data));
		await saveSubmittedCosting(Number(params.id), data, locals.user?.role);
		redirect(303, `/ventes/${params.id}`);
	})
};
