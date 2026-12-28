import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { adminOnly, grantOr404 } from '#lib/server/grant-form';
import { deleteGrant } from '#lib/server/services/grants';

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	const { id, label } = await grantOr404(params.id);
	return { id, label };
};

export const actions = {
	default: action(async (_, { params, cookies, locals }) => {
		adminOnly(locals.user);
		await deleteGrant(Number(params.id));
		redirectWith(cookies, '/exports/subventions', 'Subvention supprimée.');
	})
};
