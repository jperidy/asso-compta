import { error } from '@sveltejs/kit';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { getSender, updateSender } from '#lib/server/services/mail-sender';

export const load = async ({ params }) => {
	const sender = await getSender(Number(params.id)).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
	return { sender };
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		await updateSender(Number(params.id), parse({ name: text, email: text, replyTo: text }, data));
		redirectWith(cookies, '/reglages/communication', 'Adresse d’expédition modifiée.');
	})
};
