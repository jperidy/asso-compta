import { error } from '@sveltejs/kit';
import { db } from './db';

export async function contactOr404(id: string) {
	const contact = await db().contact.findUnique({
		where: { id: Number(id) },
		include: {
			purchases: { orderBy: { invoiceDate: 'desc' }, take: 50 },
			sales: { orderBy: { issueDate: 'desc' }, take: 50 }
		}
	});
	if (!contact) error(404, 'Contact introuvable.');
	return contact;
}
