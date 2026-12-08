import { purchaseOr404 } from '#lib/server/purchase-page';
import { operationsFor } from '#lib/server/services/bank';
import { purchaseLinks } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const purchase = await purchaseOr404(params.id);
	return {
		purchase,
		linked: (await operationsFor(purchase, '')).linked,
		inventory: await purchaseLinks(purchase.id)
	};
};
