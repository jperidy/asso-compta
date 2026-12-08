import { redirectWith } from '#lib/server/flash';
import { action, optionalId, parse } from '#lib/server/forms';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { formChoices, setParent } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const item = await equipmentOr404(params.id);
	const { equipment } = await formChoices();
	return {
		item,
		objects: equipment.filter((other) => !other.parentId && other.id !== item.id)
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { parentId } = parse({ parentId: optionalId }, data);
		await setParent(Number(params.id), parentId);
		redirectWith(
			cookies,
			`/inventaire/${params.id}`,
			parentId ? 'Matériel rattaché.' : 'Matériel détaché.'
		);
	})
};
