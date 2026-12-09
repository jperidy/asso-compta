import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import {
	action,
	cameFrom,
	hundredths,
	id,
	parse,
	pastDate,
	paymentMethod
} from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { payInvoice, unpayInvoice } from '#lib/server/services/sales';

export const load = async ({ params }) => {
	const sale = await saleOr404(params.id);
	const due = sale.kind === 'INVOICE' && ['ISSUED', 'PAID'].includes(sale.status);
	if (sale.externalSystem || !due) redirect(303, `/ventes/${sale.id}`);
	return {
		id: sale.id,
		title: saleTitle(sale),
		client: sale.contact.name,
		totalCents: sale.totalCents,
		payments: sale.invoicePayments
	};
};

export const actions = {
	pay: action(async (data, { params, cookies }) => {
		const { amount, ...payment } = parse(
			{ paymentDate: pastDate, paymentMethod, amount: hundredths },
			data
		);
		await payInvoice(Number(params.id), { ...payment, amountCents: amount });
		redirectWith(cookies, cameFrom(data, `/ventes/${params.id}`), 'Règlement enregistré.');
	}),
	unpay: action(async (data, { params, cookies }) => {
		const { payment } = parse({ payment: id }, data);
		await unpayInvoice(Number(params.id), payment);
		redirectWith(cookies, cameFrom(data, `/ventes/${params.id}`), 'Règlement annulé.');
	})
};
