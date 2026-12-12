import { today } from '#lib/domain/dates';
import { equipmentOr404 } from '#lib/server/inventory-page';

export const load = async ({ params }) => ({
	item: await equipmentOr404(params.id),
	today: today()
});
