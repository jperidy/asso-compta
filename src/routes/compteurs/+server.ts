import { json } from '@sveltejs/kit';
import { countersFor, writeCookie } from '#lib/server/services/counters';

export const GET = async ({ cookies, locals }) =>
	json(locals.user ? await countersFor(locals.user, Number(cookies.get(writeCookie)) || 0) : {});
