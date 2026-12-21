import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { splitEquipment } from '#lib/server/services/inventory';

export const load = async ({ params }) => ({ item: await equipmentOr404(params.id) });

export const actions = {
	default: action(async (_data, { params, cookies }) => {
		const ids = await splitEquipment(Number(params.id));
		redirectWith(cookies, `/inventaire/${params.id}`, `${ids.length} fiches séparées.`);
	})
};
