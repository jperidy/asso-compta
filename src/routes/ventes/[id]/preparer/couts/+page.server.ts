import { error, redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';
import { costingData, readCosting } from '#lib/server/costing-page';
import { action } from '#lib/server/forms';
import { draftQuote, stepsState } from '#lib/server/quote-steps';
import { saveCosting } from '#lib/server/services/sales';

export const load = async ({ params, locals }) => {
	if (!canEstimateCosts(locals.user?.role)) redirect(303, `/ventes/${params.id}/preparer/produits`);
	const sale = await draftQuote(params.id);
	return {
		sale: { id: sale.id, subject: sale.subject, client: sale.contact.name },
		done: stepsState(sale),
		costing: await costingData(sale.id)
	};
};

export const actions = {
	default: action(async (data, { params, locals }) => {
		if (!canEstimateCosts(locals.user?.role))
			error(403, 'Profil sans accès à l’estimation des coûts.');
		await draftQuote(params.id);
		await saveCosting(Number(params.id), await readCosting(data));
		redirect(303, `/ventes/${params.id}/preparer/produits`);
	})
};
