import { redirect } from '@sveltejs/kit';
import { action } from '#lib/server/forms';
import { readSale, readSaleDetails, saleOptions } from '#lib/server/sale-form';
import { createDraft } from '#lib/server/services/sales';

const kindOf = (url: URL) => (url.searchParams.get('type') === 'devis' ? 'QUOTE' : 'INVOICE');

export const load = async ({ url }) => ({
	kind: kindOf(url) as 'QUOTE' | 'INVOICE',
	...(await saleOptions())
});

export const actions = {
	default: action(async (data, { url }) => {
		if (kindOf(url) === 'QUOTE') {
			const quote = await createDraft('QUOTE', {
				...(await readSaleDetails(data)),
				discountBasisPoints: 0,
				lines: []
			});
			redirect(303, `/ventes/${quote.id}/preparer`);
		}
		const sale = await createDraft('INVOICE', await readSale(data));
		redirect(303, `/ventes/${sale.id}`);
	})
};
