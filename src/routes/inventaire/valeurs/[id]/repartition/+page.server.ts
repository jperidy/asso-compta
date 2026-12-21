import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { readParts } from '#lib/server/shares';
import { lineSplit, splitLine } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const split = await lineSplit(Number(params.id));
	if (!split) error(404, 'Valeur introuvable.');
	return split;
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const id = Number(params.id);
		if (data.get('equal')) {
			await splitLine(id, null);
			redirectWith(cookies, cameFrom(data, `/inventaire/valeurs/${id}`), 'Parts égales rétablies.');
		}
		await splitLine(id, readParts(data));
		redirectWith(cookies, cameFrom(data, `/inventaire/valeurs/${id}`), 'Répartition enregistrée.');
	})
};
