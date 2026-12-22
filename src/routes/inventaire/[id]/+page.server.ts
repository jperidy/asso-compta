import { today } from '#lib/domain/dates';
import { costsOfEquipment } from '#lib/server/services/allocations';
import { equipmentOr404 } from '#lib/server/inventory-page';

export const load = async ({ params }) => {
	const item = await equipmentOr404(params.id);
	return { item, today: today(), costs: await costsOfEquipment(item.id) };
};
