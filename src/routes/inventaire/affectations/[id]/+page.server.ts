import { error } from '@sveltejs/kit';
import { getAllocation } from '#lib/server/services/allocations';

export const load = async ({ params }) => {
	const allocation = await getAllocation(Number(params.id));
	if (!allocation) error(404, 'Rattachement introuvable.');
	return { allocation };
};
