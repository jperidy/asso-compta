import { purchaseOr404 } from '#lib/server/purchase-page';
import { operationsFor } from '#lib/server/services/bank';
import { lineWorklist } from '#lib/server/services/line-worklist';
import { purchaseLinks } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const purchase = await purchaseOr404(params.id);
	return {
		purchase,
		bank: await operationsFor(purchase, ''),
		inventory: await purchaseLinks(purchase.id),
		work: await lineWorklist(purchase.id)
	};
};
