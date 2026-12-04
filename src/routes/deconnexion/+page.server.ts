import { redirect } from '@sveltejs/kit';
import { logout } from '#lib/server/auth';
import { sessionCookie } from '#lib/server/session';

export const load = () => redirect(303, '/');

export const actions = {
	default: async ({ cookies }) => {
		const token = cookies.get(sessionCookie);
		if (token) await logout(token);
		cookies.delete(sessionCookie, { path: '/' });
		redirect(303, '/connexion');
	}
};
