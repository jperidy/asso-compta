import { json } from '@sveltejs/kit';
import { countersFor, writeCookie } from '#lib/server/services/counters';

export const GET = async ({ cookies, locals }) =>
	json(await countersFor(locals.user?.access ?? '', Number(cookies.get(writeCookie)) || 0));
