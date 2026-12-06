import { matchesText } from '#lib/domain/search';
import { listProducts } from '#lib/server/services/products';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const all = await listProducts();
	const products = all.filter(
		(p) => (!state || p.active === (state === 'actifs')) && matchesText(search, p.name, p.unit)
	);
	return { products, search, state, total: all.length };
};
