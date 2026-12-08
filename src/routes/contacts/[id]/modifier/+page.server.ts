import { readContact } from '#lib/server/contact-form';
import { contactOr404 } from '#lib/server/contact-page';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { listCategories, saveContact } from '#lib/server/services/directory';

export const load = async ({ params }) => ({
	contact: await contactOr404(params.id),
	categories: await listCategories('EXPENSE')
});

export const actions = {
	default: action(async (data, { params, cookies }) => {
		await saveContact(readContact(data), Number(params.id));
		redirectWith(cookies, `/contacts/${params.id}`, 'Contact enregistré.');
	})
};
