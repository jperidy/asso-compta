import { cashBook } from '#lib/server/services/cash';

export const load = async () => ({ book: await cashBook() });
