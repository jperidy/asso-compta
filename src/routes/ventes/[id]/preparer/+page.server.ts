import { redirect } from '@sveltejs/kit';
import { canEstimateCosts } from '#lib/server/access';

export const load = ({ params, locals }) => {
	redirect(
		303,
		`/ventes/${params.id}/preparer/${canEstimateCosts(locals.user?.role) ? 'couts' : 'produits'}`
	);
};
