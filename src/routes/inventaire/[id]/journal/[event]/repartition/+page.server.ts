import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { readParts } from '#lib/server/shares';
import { eventSplit, splitEvents } from '#lib/server/services/inventory';

export const load = async ({ params }) => {
	const split = await eventSplit(Number(params.id), Number(params.event));
	if (!split) error(404, 'Cette ligne du journal n’est pas répartie.');
	return split;
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await splitEvents(Number(params.id), Number(params.event), readParts(data));
		redirectWith(cookies, cameFrom(data, `/inventaire/${params.id}`), 'Répartition enregistrée.');
	})
};
