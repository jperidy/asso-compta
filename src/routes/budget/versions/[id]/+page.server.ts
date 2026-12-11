import { error } from '@sveltejs/kit';
import { getVersion } from '#lib/server/services/budget-versions';

export const load = async ({ params }) => {
	const found = await getVersion(Number(params.id));
	if (!found) error(404, 'Version introuvable.');
	return found;
};
