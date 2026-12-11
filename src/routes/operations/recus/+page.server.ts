import { listGifts } from '#lib/server/services/donations';

export const load = async () => ({ gifts: await listGifts() });
