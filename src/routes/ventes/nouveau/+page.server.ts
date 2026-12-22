import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readSale, readSaleDetails, saleOptions } from '#lib/server/sale-form';
import { createDraft } from '#lib/server/services/sales';

const kindOf = (url: URL) => (url.searchParams.get('type') === 'devis' ? 'QUOTE' : 'INVOICE');

export const load = async ({ url }) => ({
	kind: kindOf(url) as 'QUOTE' | 'INVOICE',
	...(await saleOptions())
});

export const actions = {
	default: action(async (data, { url, cookies }) => {
		if (kindOf(url) === 'QUOTE') {
			const quote = await createDraft('QUOTE', {
				...(await readSaleDetails(data)),
				discountBasisPoints: 0,
				lines: []
			});
			redirectWith(cookies, `/ventes/${quote.id}/preparer`, 'Brouillon de devis créé.');
		}
		const sale = await createDraft('INVOICE', await readSale(data));
		redirectWith(cookies, `/ventes/${sale.id}`, 'Brouillon de facture créé.');
	})
};
