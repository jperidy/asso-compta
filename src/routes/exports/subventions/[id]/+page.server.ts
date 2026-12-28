import { adminOnly, grantOr404 } from '#lib/server/grant-form';
import { grantWarnings } from '#lib/server/services/grants';

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	const grant = await grantOr404(params.id);
	return { grant, warnings: grantWarnings(grant) };
};
