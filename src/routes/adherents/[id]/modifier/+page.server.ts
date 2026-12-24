import { error } from '@sveltejs/kit';
import { readPerson } from '#lib/server/member-form';
import { db } from '#lib/server/db';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { savePerson } from '#lib/server/services/members';

export const load = async ({ params }) => {
	const person = await db().person.findUnique({ where: { id: Number(params.id) } });
	if (!person) error(404, 'Cette personne n’existe pas.');
	return { person };
};

export const actions = {
	default: action(async (data, { cookies, params }) => {
		const person = await savePerson(readPerson(data), Number(params.id));
		redirectWith(cookies, `/adherents/${person.id}`, 'Fiche enregistrée.');
	})
};
