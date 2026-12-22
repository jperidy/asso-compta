import { error, redirect } from '@sveltejs/kit';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { action } from '#lib/server/forms';
import { cancelInvoice } from '#lib/server/services/sales';

const cancellable = async (id: string) => {
	const sale = await saleOr404(id);
	if (sale.kind !== 'INVOICE' || sale.status !== 'ISSUED' || sale.invoicePayments.length) {
		error(404, 'Seule une facture émise et sans règlement s’annule par un avoir.');
	}
	return sale;
};

export const load = async ({ params }) => {
	const sale = await cancellable(params.id);
	return {
		id: sale.id,
		title: saleTitle(sale),
		client: sale.contact.name,
		subject: sale.subject,
		totalCents: sale.totalCents
	};
};

export const actions = {
	default: action(async (_, { params }) => {
		const sale = await cancellable(params.id);
		const creditNote = await cancelInvoice(sale.id);
		redirect(303, `/ventes/${creditNote.id}`);
	})
};
