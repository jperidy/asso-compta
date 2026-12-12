import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { createProduct } from '#lib/server/services/products';
import { readTillProduct } from '#lib/server/till-product';

export const actions = {
	default: action(async (data, { cookies }) => {
		const { input, picture } = readTillProduct(data);
		await createProduct(input, picture);
		redirectWith(cookies, '/comptoir/produits', 'Produit ajouté.');
	})
};
