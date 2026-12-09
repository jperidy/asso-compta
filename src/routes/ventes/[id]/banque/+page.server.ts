import { redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, id, parse, text } from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { operationsForSale, reconcile, undo } from '#lib/server/services/bank';

export const load = async ({ params, url }) => {
	const sale = await saleOr404(params.id);
	const due = sale.kind === 'INVOICE' && ['ISSUED', 'PAID'].includes(sale.status);
	if (sale.externalSystem || !due) redirect(303, `/ventes/${sale.id}`);
	const search = url.searchParams.get('recherche') ?? '';
	return {
		id: sale.id,
		title: saleTitle(sale),
		client: sale.contact.name,
		search,
		bank: await operationsForSale(
			{
				id: sale.id,
				totalCents: sale.totalCents,
				issueDate: sale.issueDate ?? '',
				number: sale.number ?? '',
				contact: sale.contact
			},
			search
		)
	};
};

export const actions = {
	link: action(async (data, { params, cookies }) => {
		const { line, partial } = parse({ line: id, partial: text }, data);
		await reconcile(line, [`sale:${Number(params.id)}`], true, partial === 'yes', true);
		redirectWith(
			cookies,
			cameFrom(data, `/ventes/${params.id}`),
			'Facture rapprochée de l’opération bancaire.'
		);
	}),
	unlink: action(async (data, { params, cookies }) => {
		const { line } = parse({ line: id }, data);
		await undo(line);
		redirectWith(cookies, cameFrom(data, `/ventes/${params.id}`), 'Association annulée.');
	})
};
