import { redirect } from '@sveltejs/kit';
import { canSee } from '#lib/domain/permissions';
import { tillProducts } from '#lib/server/services/products';

/** One catalogue for the whole application; this list is for whoever only has the till */
export const load = async ({ locals }) => {
	if (canSee(locals.user?.access, '/ventes')) redirect(303, '/ventes/produits');
	return { products: await tillProducts({ all: true }) };
};
