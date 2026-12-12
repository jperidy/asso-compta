import { error } from '@sveltejs/kit';
import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import {
	deleteProduct,
	getProduct,
	removeProductPhoto,
	updateProduct
} from '#lib/server/services/products';
import { readTillProduct } from '#lib/server/till-product';

async function productOr404(id: string) {
	const product = await getProduct(Number(id));
	if (!product) error(404, 'Produit introuvable.');
	return product;
}

export const load = async ({ params }) => ({ product: await productOr404(params.id) });

export const actions = {
	save: action(async (data, { params, cookies }) => {
		const { id } = await productOr404(params.id);
		const { input, picture } = readTillProduct(data);
		await updateProduct(id, input, picture);
		redirectWith(cookies, '/comptoir/produits', 'Produit enregistré.');
	}),
	removePhoto: action(async (_, { params, cookies }) => {
		await removeProductPhoto(Number(params.id));
		redirectWith(cookies, `/comptoir/produits/${params.id}`, 'Image retirée.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteProduct(Number(params.id));
		redirectWith(cookies, '/comptoir/produits', 'Produit supprimé.');
	})
};
