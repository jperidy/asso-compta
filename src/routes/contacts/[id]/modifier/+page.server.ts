import { error, redirect } from '@sveltejs/kit';
import { seenBy } from '#lib/server/directory-page';
import { BusinessError } from '#lib/server/errors';
import { readContact } from '#lib/server/contact-form';
import { contactOr404 } from '#lib/server/contact-page';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listCategories, saveContact } from '#lib/server/services/directory';

export const load = async ({ params, locals }) => {
	const contact = await contactOr404(params.id);
	const person = contact.persons[0];
	if (person) {
		if (seenBy(locals.user).people) redirect(307, `/adherents/${person.id}`);
		error(
			403,
			'Cette fiche est celle d’une personne du registre : elle se modifie avec l’accès « Contacts : personnes et adhésions ».'
		);
	}
	return {
		contact,
		categories: await listCategories('EXPENSE')
	};
};

export const actions = {
	default: action(async (data, { params, cookies }) => {
		const { kind, persons } = await contactOr404(params.id);
		// Joined to a person, the coordinates and the uses are changed from their record
		if (persons.length)
			throw new BusinessError('Cette fiche se modifie depuis celle de la personne.');
		await saveContact(readContact(data, kind), Number(params.id));
		redirectWith(cookies, `/contacts/${params.id}`, 'Contact enregistré.');
	})
};
