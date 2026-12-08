import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readEquipment } from '#lib/server/inventory-form';
import { equipmentOr404 } from '#lib/server/inventory-page';
import { deleteEquipment, formChoices, updateEquipment } from '#lib/server/services/inventory';

export const load = async ({ params }) => ({
	item: await equipmentOr404(params.id),
	families: (await formChoices()).families
});

export const actions = {
	save: action(async (data, { params, cookies }) => {
		await updateEquipment(Number(params.id), readEquipment(data));
		redirectWith(cookies, `/inventaire/${params.id}`, 'Fiche mise à jour.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteEquipment(Number(params.id));
		redirectWith(cookies, '/inventaire', 'Fiche supprimée.');
	})
};
