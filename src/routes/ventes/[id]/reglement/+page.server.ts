import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, parse, pastDate, paymentMethod } from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { payInvoice, unpayInvoice } from '#lib/server/services/sales';

export const load = async ({ params }) => {
	const sale = await saleOr404(params.id);
	const due = sale.kind === 'INVOICE' && sale.status === 'ISSUED';
	if (sale.externalSystem || (!due && sale.status !== 'PAID')) redirect(303, `/ventes/${sale.id}`);
	return {
		id: sale.id,
		title: saleTitle(sale),
		client: sale.contact.name,
		totalCents: sale.totalCents,
		paymentDate: sale.status === 'PAID' ? sale.paymentDate : null
	};
};

export const actions = {
	pay: action(async (data, { params, cookies }) => {
		await payInvoice(Number(params.id), parse({ paymentDate: pastDate, paymentMethod }, data));
		redirectWith(cookies, `/ventes/${params.id}`, 'Règlement enregistré.');
	}),
	unpay: action(async (_, { params, cookies }) => {
		await unpayInvoice(Number(params.id));
		redirectWith(cookies, `/ventes/${params.id}`, 'Règlement annulé.');
	})
};
