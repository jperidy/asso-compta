import { today } from '#lib/domain/dates';
import { formatEuros } from '#lib/domain/money';
import { redirectWith } from '#lib/server/flash';
import { action, counterPaymentMethod, optionalId, parse, pastDate } from '#lib/server/forms';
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
	default: action(async (data, { cookies }) => {
		const { date, method, contactId } = parse(
			{ date: pastDate, method: counterPaymentMethod, contactId: optionalId },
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
		const sold = (await ticket(id))!;
		// The till stays open for the next customer
		redirectWith(
			cookies,
			`/comptoir?vente=${id}`,
			`Vente ${sold.number} encaissée : ${formatEuros(sold.totalCents)}.`
		);
	})
};
