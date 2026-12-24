import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { saveGroup } from '#lib/server/services/mail-audience';

export const actions = {
	default: action(async (data, { cookies }) => {
		const { name } = parse({ name: required }, data);
		const group = await saveGroup(name);
		redirectWith(
			cookies,
			`/communication/groupes/${group.id}/membres`,
			'Groupe créé : ajoutez ses membres.'
		);
	})
};
