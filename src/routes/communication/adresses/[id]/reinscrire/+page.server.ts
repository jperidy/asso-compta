import { db } from '#lib/server/db';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { resubscribeByStaff } from '#lib/server/services/mail-address';

export const load = async ({ params }) => {
	const address = await db().mailAddress.findUnique({ where: { id: Number(params.id) } });
	if (!address) throw new BusinessError('Cette adresse n’existe pas.');
	return { email: address.email, reason: address.statusReason, by: address.statusBy };
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		await resubscribeByStaff(Number(params.id), parse({ reason: required }, data).reason);
		redirectWith(cookies, '/communication/adresses', 'Adresse réinscrite.');
	})
};
