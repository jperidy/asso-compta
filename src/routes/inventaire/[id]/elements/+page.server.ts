import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { addParts, formChoices } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const item = await equipmentOr404(params.id);
	const { equipment } = await formChoices();
	const objects = new Set(equipment.map((other) => other.parentId));
	return {
		item,
		free: equipment.filter(
			(other) => !other.parentId && other.id !== item.id && !objects.has(other.id)
		)
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await addParts(Number(params.id), data.getAll('equipment').map(Number));
		redirectWith(cookies, `/inventaire/${params.id}`, 'Éléments rattachés.');
	})
};
