import { redirect } from '@sveltejs/kit';

export const load = ({ params }) => {
	redirect(303, `/ventes/${params.id}/preparer/produits`);
};
