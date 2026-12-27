import { error, redirect } from '@sveltejs/kit';
import { axisChoices } from './services/axis';
import { listCategories, listContacts } from './services/directory';
import { getPurchase } from './services/purchases';

/** `current`: the supplier already on the record stays offered, whatever became of its tags */
export async function purchaseOptions(current?: number | null) {
	const [contacts, categories, axis] = await Promise.all([
		listContacts(),
		listCategories('EXPENSE'),
		axisChoices()
	]);
	return {
		axis,
		contacts: contacts.filter((c) => c.id === current || (c.kind !== 'CLIENT' && c.active)),
		categories
	};
}

export async function purchaseOr404(id: string) {
	const purchase = await getPurchase(Number(id));
	if (!purchase) error(404, 'Dépense introuvable.');
	return purchase;
}

/** A cancelled purchase has nothing left to change */
export async function activePurchase(id: string) {
	const purchase = await purchaseOr404(id);
	if (purchase.cancelledAt) redirect(303, `/depenses/${purchase.id}`);
	return purchase;
}
