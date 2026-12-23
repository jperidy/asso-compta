import { redirect } from '@sveltejs/kit';
import { clientAddress, login } from '#lib/server/auth';
import { action, parse, required } from '#lib/server/forms';
import { setSessionCookie } from '#lib/server/session';
import { isInstalled } from '#lib/server/setup';

export const load = async ({ url }) => {
	if (!(await isInstalled())) redirect(303, '/installation');
	return { missingFiles: Number(url.searchParams.get('justificatifs')) || 0 };
};

export const actions = {
	default: action(async (data, event) => {
		const { cookies, url } = event;
		const { email, password } = parse({ email: required, password: required }, data);
		setSessionCookie(cookies, await login(email, password, clientAddress(event)), url);
		redirect(303, '/');
	})
};
