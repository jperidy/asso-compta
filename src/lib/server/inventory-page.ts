import { error } from '@sveltejs/kit';
import { getEquipment } from './services/inventory';

export async function equipmentOr404(id: string) {
	const item = await getEquipment(Number(id));
	if (!item) error(404, 'Fiche introuvable.');
	return item;
}
