import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { passwordNote, readSender } from '#lib/server/sender-form';
import { createSender, possibleUsers } from '#lib/server/services/mail-sender';

export const load = async () => ({ people: await possibleUsers() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const { checked } = await createSender(readSender(data));
		redirectWith(
			cookies,
			'/reglages/communication',
			`Adresse d’expédition ajoutée.${passwordNote(checked)}`
		);
	})
};
