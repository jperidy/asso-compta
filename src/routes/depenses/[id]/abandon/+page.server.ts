import { redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom, parse, pastDate } from '#lib/server/forms';
import { activePurchase } from '#lib/server/purchase-page';
import { waiveClaim } from '#lib/server/services/purchases';

export const load = async ({ params }) => {
	const purchase = await activePurchase(params.id);
	if (!purchase.claimantName || purchase.paymentDate) redirect(303, `/depenses/${purchase.id}`);
	return { purchase, today: today() };
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { paymentDate } = parse({ paymentDate: pastDate }, data);
		await waiveClaim(Number(params.id), paymentDate);
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Abandon de frais enregistré.');
	})
};
