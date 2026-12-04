import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { login } from '#lib/server/auth';
import { action, confirmedPassword, parse, required } from '#lib/server/forms';
import { setSessionCookie } from '#lib/server/session';
import { install, isInstalled } from '#lib/server/setup';

export const load = async () => {
	if (await isInstalled()) redirect(303, '/connexion');
};

export const actions = {
	default: action(async (data, { cookies, url }) => {
		const input = parse(
			{
				organizationName: required,
				userName: required,
				email: z.email('Adresse e-mail invalide.')
			},
			data
		);
		const password = confirmedPassword(data);
		await install({ ...input, password });
		setSessionCookie(cookies, await login(input.email, password), url);
		redirect(303, '/bienvenue');
	})
};
