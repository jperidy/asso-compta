import { tillProducts } from '#lib/server/services/products';

export const load = async () => ({ products: await tillProducts({ all: true }) });
