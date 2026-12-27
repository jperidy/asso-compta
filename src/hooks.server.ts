import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { sessionUser } from '#lib/server/auth';
import { backupIfDue } from '#lib/server/backup';
import { isInstalled } from '#lib/server/setup';
import { sessionCookie } from '#lib/server/session';
import { limitedAllows, requiredAccess } from '#lib/server/access';
import { disabledModules, isSetupComplete } from '#lib/server/organization';
import { forgetMenuCounters, writeCookie } from '#lib/server/services/counters';
import { isEnabled } from '#lib/domain/modules';
import { isAdmin, levelForPath } from '#lib/domain/permissions';
import { runAs } from '#lib/server/actor';

export const handle: Handle = async ({ event, resolve }) => {
	if (building) return resolve(event);
	const token = event.cookies.get(sessionCookie);
	const path = event.url.pathname;
	// The counters are asked for by a tab nobody may be looking at: not a use of the session
	event.locals.user = token ? await sessionUser(token, { touch: path !== '/compteurs' }) : null;
	const access = requiredAccess(path, event.request.method);

	if (access !== 'public') {
		if (!event.locals.user) {
			redirect(303, (await isInstalled()) ? '/connexion' : '/installation');
		}
		const { user } = event.locals;
		if (access === 'admin' && !isAdmin(user)) error(403, 'Réservé aux administrateurs.');
		const level = levelForPath(user.access, path);
		if (level === 'none') error(403, 'Vous n’avez pas accès à cette partie de l’application.');
		if (access === 'write' && level === 'read') {
			error(403, 'Vous disposez uniquement de la consultation sur cette partie.');
		}
		if (
			access === 'write' &&
			level === 'limited' &&
			!limitedAllows(path, event.request.method, event.url.search)
		) {
			error(403, 'Votre accès ne permet pas cette action.');
		}
		if (isAdmin(user) && !['/bienvenue', '/deconnexion'].includes(path)) {
			if (!(await isSetupComplete())) redirect(303, '/bienvenue');
		}
	}

	if (!isEnabled(path, await disabledModules()))
		error(404, 'Cette partie de l’application est désactivée.');

	// Never beside a write, a restore least of all
	// The menu counters are asked for by a tab nobody may be looking at: not a visit
	if (event.locals.user && event.request.method === 'GET' && path !== '/compteurs')
		void backupIfDue();

	const { user } = event.locals;
	if (user && event.request.method !== 'GET') {
		event.cookies.set(writeCookie, String(Date.now()), { path: '/', maxAge: 60 });
	}
	const response = await runAs(
		user ? { id: user.id, name: user.name, access: user.access } : null,
		() => resolve(event)
	);
	if (event.request.method !== 'GET') forgetMenuCounters();
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'same-origin');
	response.headers.set('x-frame-options', 'SAMEORIGIN');
	response.headers.set('permissions-policy', 'geolocation=(), microphone=(), payment=()');
	if (event.url.protocol === 'https:') {
		response.headers.set('strict-transport-security', 'max-age=15552000');
	}
	// A page may decide otherwise, as the pictures of the till do
	if (!response.headers.has('cache-control')) response.headers.set('cache-control', 'no-store');
	// A private tool: no search engine should list it, PDF and downloads included
	response.headers.set('x-robots-tag', 'noindex, nofollow');
	return response;
};
