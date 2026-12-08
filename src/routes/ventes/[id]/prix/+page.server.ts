import { error, redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { costingData, readCosting } from '#lib/server/costing-page';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { saleOr404, saleTitle } from '#lib/server/sale-page';
import { saveCosting } from '#lib/server/services/sales';

const refused = 'Profil sans accès à l’estimation des coûts.';

export const load = async ({ params, locals }) => {
	if (!canEstimateCosts(locals.user?.role)) error(403, refused);
	const sale = await saleOr404(params.id);
	if (sale.kind !== 'QUOTE') redirect(303, `/ventes/${sale.id}`);
	return {
		sale: { ...sale, issuedSnapshot: null },
		title: saleTitle(sale),
		costing: await costingData(sale.id)
	};
};

export const actions = {
	default: action(async (data, { params, locals, cookies }) => {
		if (!canEstimateCosts(locals.user?.role)) error(403, refused);
		await saveCosting(Number(params.id), await readCosting(data));
		redirectWith(cookies, `/ventes/${params.id}/prix`, 'Prix minimum recalculé.');
	})
};
