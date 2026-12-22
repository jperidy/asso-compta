import { error } from '@sveltejs/kit';
import { getAssembly, getEquipment } from './services/inventory';

export async function equipmentOr404(id: string) {
	const item = await getEquipment(Number(id));
	if (!item) error(404, 'Fiche introuvable.');
	return item;
}

export async function assemblyOr404(id: string | number) {
	const assembly = await getAssembly(Number(id));
	if (!assembly) error(404, 'Ensemble introuvable.');
	return assembly;
}
