import { redirectWith } from '#lib/server/flash';
import { action, keepOrigin, optionalId, parse } from '#lib/server/forms';
import { adminOnly, agreementChoices, readGrant } from '#lib/server/grant-form';
import { addGrant, freeBookings } from '#lib/server/services/grants';

export const load = async ({ url, locals }) => {
	adminOnly(locals.user);
	const entry = Number(url.searchParams.get('ecriture')) || 0;
	return {
		agreements: await agreementChoices(),
		booking: entry ? ((await freeBookings()).find((item) => item.id === entry) ?? null) : null
	};
};

export const actions = {
	default: action(async (data, { cookies, locals }) => {
		adminOnly(locals.user);
		const { entry } = parse({ entry: optionalId }, data);
		const grant = await addGrant(readGrant(data), entry);
		redirectWith(
			cookies,
			keepOrigin(data, `/exports/subventions/${grant.id}`),
			'Subvention ajoutée.'
		);
	})
};
