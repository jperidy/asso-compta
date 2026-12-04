import type { Cookies } from '@sveltejs/kit';
import { sessionDurationMs } from './auth';

export const sessionCookie = 'session';

export const setSessionCookie = (cookies: Cookies, token: string, url: URL) =>
	cookies.set(sessionCookie, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: sessionDurationMs / 1000
	});
