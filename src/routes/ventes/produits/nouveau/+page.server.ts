import { action, hundredths, parse, required } from '#lib/server/forms';
import { redirectWith } from '#lib/server/flash';
import { createProduct } from '#lib/server/services/products';

export const actions = {
	default: action(async (data, { cookies }) => {
		const input = parse({ name: required, unit: required, unitPrice: hundredths }, data);
		await createProduct({ name: input.name, unit: input.unit, unitPriceCents: input.unitPrice });
		redirectWith(cookies, '/ventes/produits', 'Produit ajouté.');
	})
};
