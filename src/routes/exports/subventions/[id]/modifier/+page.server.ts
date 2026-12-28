import { redirectWith } from '#lib/server/flash';
import { action, keepOrigin } from '#lib/server/forms';
import { adminOnly, agreementChoices, grantOr404, readGrant } from '#lib/server/grant-form';
import { updateGrant } from '#lib/server/services/grants';

export const load = async ({ params, locals }) => {
	adminOnly(locals.user);
	const grant = await grantOr404(params.id);
	const agreements = await agreementChoices();
	// One closed off since then stays the one of this grant
	if (grant.agreement && !agreements.some(([id]) => id === grant.agreementId)) {
		agreements.push([grant.agreement.id, grant.agreement.title]);
	}
	return { grant, agreements };
};

export const actions = {
	default: action(async (data, { params, cookies, locals }) => {
		adminOnly(locals.user);
		await updateGrant(Number(params.id), readGrant(data));
		redirectWith(
			cookies,
			keepOrigin(data, `/exports/subventions/${params.id}`),
			'Subvention mise à jour.'
		);
	})
};
