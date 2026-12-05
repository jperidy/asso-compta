import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { sessionUser } from '#lib/server/auth';
import { isInstalled } from '#lib/server/setup';
import { sessionCookie } from '#lib/server/session';
import { requiredAccess } from '#lib/server/access';
import { isSetupComplete } from '#lib/server/organization';

export const handle: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	const token = event.cookies.get(sessionCookie);
	event.locals.user = token ? await sessionUser(token) : null;
	const path = event.url.pathname;
	const access = requiredAccess(path, event.request.method);

	if (access !== 'public') {
		if (!event.locals.user) {
			redirect(303, (await isInstalled()) ? '/connexion' : '/installation');
		}
		const { role } = event.locals.user;
		if (access === 'admin' && role !== 'ADMIN') error(403, 'Réservé aux administrateurs.');
		if (access === 'write' && role === 'VIEWER') {
			error(403, 'Votre profil permet uniquement la consultation.');
		}
		if (role === 'ADMIN' && !['/bienvenue', '/deconnexion'].includes(path)) {
			if (!(await isSetupComplete())) redirect(303, '/bienvenue');
		}
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'same-origin');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('cache-control', 'no-store');
	// A private tool: no search engine should list it, PDF and downloads included
	response.headers.set('x-robots-tag', 'noindex, nofollow');
	return response;
};
