import { isAdmin } from '#lib/domain/permissions';
import { error } from '@sveltejs/kit';
import { action } from '#lib/server/forms';
import { cancelManualEntry, getManualEntry } from '#lib/server/services/manual-entries';

export const load = async ({ params }) => {
	const entry = await getManualEntry(Number(params.id) || 0);
	if (!entry) error(404, 'Écriture introuvable.');
	return { entry };
};

export const actions = {
	cancel: action(async (_data, { params, locals }) => {
		if (!isAdmin(locals.user)) error(403, 'Réservé aux administrateurs.');
		await cancelManualEntry(Number(params.id));
		return { done: 'Écriture annulée par une écriture inverse.' };
	})
};
