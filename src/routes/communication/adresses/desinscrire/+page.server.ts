import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { requireAddress, unsubscribeByStaff } from '#lib/server/services/mail-address';

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse({ email: required, reason: required }, data);
		await unsubscribeByStaff(requireAddress(input.email), input.reason);
		redirectWith(
			cookies,
			'/communication/adresses?filtre=unsubscribed',
			'Désinscription enregistrée.'
		);
	})
};
