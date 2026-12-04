import { redirect } from '@sveltejs/kit';
import { login } from '#lib/server/auth';
import { action, confirmedPassword } from '#lib/server/forms';
import { setSessionCookie } from '#lib/server/session';
import { choosePassword, tokenUser } from '#lib/server/services/users';

export const load = async ({ params }) => ({ account: await tokenUser(params.token) });

export const actions = {
	default: action(async (data, { params, cookies, url }) => {
		const password = confirmedPassword(data);
		const user = await choosePassword(params.token, password);
		setSessionCookie(cookies, await login(user.email, password), url);
		redirect(303, '/');
	})
};
