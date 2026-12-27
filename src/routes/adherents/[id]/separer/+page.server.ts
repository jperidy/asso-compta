import { error } from '@sveltejs/kit';
import { changedBy, requireBoth } from '#lib/server/directory-page';
import { BusinessError } from '#lib/server/errors';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { separateBilling } from '#lib/server/services/contact-links';
import { displayName, getPerson } from '#lib/server/services/members';

export const load = async ({ params, locals }) => {
	requireBoth(changedBy(locals.user));
	const { person } = await getPerson(Number(params.id)).catch((e) => {
		if (e instanceof BusinessError) error(404, e.message);
		throw e;
	});
	if (!person.contact) error(404, 'Cette personne n’a pas de fiche de facturation.');
	return { id: person.id, name: displayName(person), billingName: person.contact.name };
};

export const actions = {
	separate: action(async (_data, { params, cookies, locals }) => {
		requireBoth(changedBy(locals.user));
		await separateBilling(Number(params.id));
		redirectWith(cookies, `/adherents/${params.id}`, 'Fiches séparées.');
	})
};
