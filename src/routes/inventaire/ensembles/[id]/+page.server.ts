import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { assemblyPage } from '#lib/server/inventory-groups';

export const load = async ({ params }) => {
	const page = await assemblyPage(Number(params.id), today());
	if (!page) error(404, 'Ensemble introuvable.');
	return page;
};
