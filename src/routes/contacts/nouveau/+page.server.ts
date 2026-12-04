import { redirect } from '@sveltejs/kit';
import { readContact } from '#lib/server/contact-form';
import { action } from '#lib/server/forms';
import { listCategories, saveContact } from '#lib/server/services/directory';

export const load = async () => ({ categories: await listCategories('EXPENSE') });

export const actions = {
	default: action(async (data) => {
		await saveContact(readContact(data));
		redirect(303, '/contacts');
	})
};
