import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { deleteDraft } from '#lib/server/services/sales';

const draftOr404 = async (id: string) => {
	const sale = await saleOr404(id);
	if (sale.status !== 'DRAFT') error(404, 'Seul un brouillon peut être supprimé.');
	return sale;
};

export const load = async ({ params }) => {
	const sale = await draftOr404(params.id);
	return {
		id: sale.id,
		kind: sale.kind,
		title: saleTitle(sale),
		client: sale.contact.name,
		subject: sale.subject,
		totalCents: sale.totalCents
	};
};

export const actions = {
	delete: action(async (data, { params, cookies }) => {
		const sale = await draftOr404(params.id);
		await deleteDraft(sale.id);
		redirectWith(
			cookies,
			cameFrom(data, `/ventes?type=${sale.kind === 'QUOTE' ? 'devis' : 'factures'}`),
			sale.kind === 'QUOTE' ? 'Devis supprimé.' : 'Brouillon supprimé.'
		);
	})
};
