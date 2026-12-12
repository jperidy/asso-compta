import { json } from '@sveltejs/kit';
import { cachedMenuCounters, writeCookie } from '#lib/server/services/counters';

export const GET = async ({ cookies }) =>
	json(await cachedMenuCounters(Number(cookies.get(writeCookie)) || 0));
