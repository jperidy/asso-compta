import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { readPurchase } from '#lib/server/purchase-form';
import { activePurchase, purchaseOptions } from '#lib/server/purchase-page';
import { cancelPurchase, updatePurchase } from '#lib/server/services/purchases';

export const load = async ({ params }) => ({
	purchase: await activePurchase(params.id),
	...(await purchaseOptions())
});

export const actions = {
	update: action(async (data, { params, cookies }) => {
		await updatePurchase(Number(params.id), await readPurchase(data));
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Dépense mise à jour.');
	}),
	cancel: action(async (data, { params, cookies }) => {
		await cancelPurchase(Number(params.id));
		redirectWith(cookies, cameFrom(data, `/depenses/${params.id}`), 'Dépense annulée.');
	})
};
