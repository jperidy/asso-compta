import { readPerson } from '#lib/server/member-form';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { savePerson } from '#lib/server/services/members';

export const actions = {
	default: action(async (data, { cookies }) => {
		const person = await savePerson(readPerson(data));
		redirectWith(cookies, `/adherents/${person.id}`, 'Personne enregistrée.');
	})
};
