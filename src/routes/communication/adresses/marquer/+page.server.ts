import { redirectWith } from '#lib/server/flash';
import { action, parse, required, text } from '#lib/server/forms';
import { holdAddress, holdReasons, requireAddress } from '#lib/server/services/mail-address';

export const load = async ({ url }) => ({
	reasons: holdReasons,
	email: url.searchParams.get('email') ?? ''
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse({ email: required, reason: required, note: text }, data);
		await holdAddress(requireAddress(input.email), input.reason, input.note);
		redirectWith(
			cookies,
			'/communication/adresses?filtre=held',
			'Adresse mise de côté : elle ne reçoit plus rien.'
		);
	})
};
