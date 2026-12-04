import { redirect } from '@sveltejs/kit';
import { costingData, saveSubmittedCosting } from '#lib/server/costing-page';
import { action } from '#lib/server/forms';
import { readSale, saleOptions } from '#lib/server/sale-form';
import { createDraft } from '#lib/server/services/sales';

const kindOf = (url: URL) => (url.searchParams.get('type') === 'devis' ? 'QUOTE' : 'INVOICE');

export const load = async ({ url, locals }) => ({
	kind: kindOf(url) as 'QUOTE' | 'INVOICE',
	costing: locals.user?.role === 'ADMIN' ? await costingData() : null,
	...(await saleOptions())
});

export const actions = {
	default: action(async (data, { url, locals }) => {
		const sale = await createDraft(kindOf(url), await readSale(data));
		if (sale.kind === 'QUOTE') await saveSubmittedCosting(sale.id, data, locals.user?.role);
		redirect(303, `/ventes/${sale.id}`);
	})
};
