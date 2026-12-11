import { error, redirect } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { saleOr404 } from '#lib/server/sale-page';
import { axisChoices } from '#lib/server/services/axis';
import { reclassifyInvoice, revenueAccounts } from '#lib/server/services/sales-import';

async function externalInvoice(id: string) {
	const sale = await saleOr404(id);
	if (!sale.externalSystem) error(404, 'Ce document n’est pas une reprise.');
	if (sale.kind !== 'INVOICE' && sale.kind !== 'CREDIT_NOTE') redirect(303, `/ventes/${sale.id}`);
	return sale;
}

export const load = async ({ params }) => {
	const sale = await externalInvoice(params.id);
	return {
		sale: {
			id: sale.id,
			externalRef: sale.externalRef,
			lines: sale.lines.map((line) => ({
				id: line.id,
				designation: line.designation,
				accountCode: line.accountCode,
				axisValueId: line.axisValueId,
				modified: line.modified
			}))
		},
		accounts: await revenueAccounts(),
		axis: await axisChoices()
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const sale = await externalInvoice(params.id);
		const changes = sale.lines.map((line) => ({
			lineId: line.id,
			accountCode: String(data.get(`account-${line.id}`) ?? line.accountCode),
			axisValueId: Number(data.get(`axis-${line.id}`)) || null
		}));
		await reclassifyInvoice(sale.id, changes);
		redirectWith(cookies, cameFrom(data, `/ventes/${sale.id}`), 'Classement enregistré.');
	})
};
