import { redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { formatEuros } from '#lib/domain/money';
import {
	action,
	counterPaymentMethod,
	optionalHundredths,
	optionalId,
	parse,
	pastDate
} from '#lib/server/forms';
import { BusinessError } from '#lib/server/errors';
import { counterSale, ticket } from '#lib/server/services/counter';
import { listContacts } from '#lib/server/services/directory';
import { tillProducts } from '#lib/server/services/products';

export const load = async ({ url }) => ({
	products: await tillProducts(),
	contacts: await listContacts(),
	sold: await ticket(Number(url.searchParams.get('vente'))),
	today: today()
});

export const actions = {
	default: action(async (data) => {
		const { date, method, contactId, given } = parse(
			{
				date: pastDate,
				method: counterPaymentMethod,
				contactId: optionalId,
				given: optionalHundredths
			},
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
		if (method === 'CASH' && given) {
			const prices = new Map((await tillProducts()).map((p) => [p.id, p.unitPriceCents]));
			const total = items.reduce((sum, i) => sum + (prices.get(i.productId) ?? 0) * i.quantity, 0);
			if (given < total)
				throw new BusinessError(`Il manque ${formatEuros(total - given)} en espèces.`, 'given');
		}
		const id = await counterSale({ date, items, method, contactId });
		// The till stays open for the next customer, and shows the last sale itself
		redirect(303, `/comptoir?vente=${id}`);
	})
};
