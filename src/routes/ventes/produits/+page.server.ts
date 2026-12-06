import { listProducts } from '#lib/server/services/products';

export const load = async () => ({ products: await listProducts() });
