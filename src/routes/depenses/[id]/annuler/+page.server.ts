import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { activePurchase } from '#lib/server/purchase-page';
import { cancelPurchase } from '#lib/server/services/purchases';

export const load = async ({ params }) => {
	const purchase = await activePurchase(params.id);
	return {
		id: purchase.id,
		number: purchase.number,
		label: purchase.label,
		amountCents: purchase.amountCents
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await cancelPurchase(Number(params.id));
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Dépense annulée.');
	})
};
