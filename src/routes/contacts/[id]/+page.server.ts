import { error } from '@sveltejs/kit';
import { readContact } from '#lib/server/contact-form';
import { db } from '#lib/server/db';
import { action } from '#lib/server/forms';
import { listCategories, saveContact } from '#lib/server/services/directory';

export const load = async ({ params }) => {
	const contact = await db().contact.findUnique({
		where: { id: Number(params.id) },
		include: {
			purchases: { orderBy: { invoiceDate: 'desc' }, take: 50 },
			sales: { orderBy: { issueDate: 'desc' }, take: 50 }
		}
	});
	if (!contact) error(404, 'Contact introuvable.');
	return { contact, categories: await listCategories('EXPENSE') };
};

export const actions = {
	default: action(async (data, { params }) => {
		await saveContact(readContact(data), Number(params.id));
		return { done: 'Contact enregistré.' };
	})
};
