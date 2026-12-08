import { classification } from '#lib/server/services/inventory';

export const load = async () => ({ categories: await classification() });
