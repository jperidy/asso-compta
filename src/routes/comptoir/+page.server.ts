import { redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { action, optionalId, parse, pastDate, paymentMethod } from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { counterSale } from '#lib/server/services/counter';
import { listContacts } from '#lib/server/services/directory';
import { listProducts } from '#lib/server/services/products';

export const load = async () => ({
	products: await listProducts(true),
	contacts: await listContacts(),
	today: today()
});

export const actions = {
	default: action(async (data) => {
		const { date, method, contactId } = parse(
			{ date: pastDate, method: paymentMethod, contactId: optionalId },
			data
		);
		const items = [...data]
			.filter(([name]) => name.startsWith('qty-'))
			.map(([name, value]) => ({
				productId: Number(name.slice(4)),
				quantity: Math.floor(Number(value))
			}))
			.filter((item) => Number.isFinite(item.quantity) && item.quantity > 0);
		if (!items.length) throw new BusinessError('Ajoutez au moins un article.');
		const id = await counterSale({ date, items, method, contactId });
		redirect(303, `/ventes/${id}`);
	})
};
