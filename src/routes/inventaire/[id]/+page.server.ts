import { equipmentOr404 } from '#lib/server/inventory-page';

export const load = async ({ params }) => ({ item: await equipmentOr404(params.id) });
