import { redirectWith } from '#lib/server/flash';
import { action, parse, text } from '#lib/server/forms';
import { createSender } from '#lib/server/services/mail-sender';

export const actions = {
	default: action(async (data, { cookies }) => {
		await createSender(parse({ name: text, email: text, replyTo: text }, data));
		redirectWith(cookies, '/reglages/communication', 'Adresse d’expédition ajoutée.');
	})
};
