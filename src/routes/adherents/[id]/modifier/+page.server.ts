import { error } from '@sveltejs/kit';
import { readBilling, wantsBilling } from '#lib/server/contact-form';
import { filledBy } from '#lib/server/directory-page';
import { readPerson } from '#lib/server/member-form';
import { db } from '#lib/server/db';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listCategories } from '#lib/server/services/directory';
import { displayName, savePerson } from '#lib/server/services/members';

export const load = async ({ params, locals }) => {
	const person = await db().person.findUnique({
		where: { id: Number(params.id) },
		include: { contact: true }
	});
	if (!person) error(404, 'Cette personne n’existe pas.');
	const scope = filledBy(locals.user);
	return {
		person: { ...person, contact: scope.partners ? person.contact : null },
		name: displayName(person),
		scope,
		categories: scope.partners ? await listCategories('EXPENSE') : []
	};
};

export const actions = {
	default: action(async (data, { cookies, params, locals }) => {
		const id = Number(params.id);
		const input = readPerson(data);
		const { contactId } = await db().person.findUniqueOrThrow({ where: { id } });
		const billing =
			filledBy(locals.user).partners && (contactId || wantsBilling(data))
				? {
						...readBilling(data),
						name: String(data.get('billingName') ?? '') || displayName(input)
					}
				: undefined;
		await savePerson(input, id, billing);
		redirectWith(cookies, `/adherents/${id}`, 'Fiche enregistrée.');
	})
};
