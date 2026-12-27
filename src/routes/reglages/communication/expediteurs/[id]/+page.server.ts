import { error } from '@sveltejs/kit';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { passwordNote, readSender } from '#lib/server/sender-form';
import { getSender, possibleUsers, updateSender } from '#lib/server/services/mail-sender';

export const load = async ({ params }) => {
	const sender = await getSender(Number(params.id)).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
	return { sender, people: await possibleUsers() };
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const { checked } = await updateSender(Number(params.id), readSender(data));
		redirectWith(
			cookies,
			'/reglages/communication',
			`Adresse d’expédition modifiée.${passwordNote(checked)}`
		);
	})
};
