import { listCategories, listContacts } from './services/directory';

export async function purchaseOptions() {
	const [contacts, categories] = await Promise.all([listContacts(), listCategories('EXPENSE')]);
	return {
		contacts: contacts.filter((c) => c.kind !== 'CLIENT' && c.active),
		categories
	};
}
