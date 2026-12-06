import { error } from '@sveltejs/kit';
import { action, checkbox, hundredths, parse, required } from '#lib/server/forms';
import { redirectWith } from '#lib/server/flash';
import { deleteProduct, getProduct, updateProduct } from '#lib/server/services/products';

export const load = async ({ params }) => {
	const product = await getProduct(Number(params.id));
	if (!product) error(404, 'Produit introuvable.');
	return { product };
};

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const input = parse(
			{ name: required, unit: required, unitPrice: hundredths, active: checkbox },
			data
		);
		await updateProduct(Number(params.id), {
			name: input.name,
			unit: input.unit,
			unitPriceCents: input.unitPrice,
			active: input.active
		});
		redirectWith(cookies, '/ventes/produits', 'Produit enregistré.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteProduct(Number(params.id));
		redirectWith(cookies, '/ventes/produits', 'Produit supprimé.');
	})
};
