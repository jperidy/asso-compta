import { z } from 'zod';
import { action, confirmedPassword, parse, required } from '#lib/server/forms';
import { sessionCookie } from '#lib/server/session';
import { changeOwnPassword, getProfile, updateProfile } from '#lib/server/services/users';

// A password is never trimmed: its spaces count
const secret = z.string().default('');

export const load = async ({ locals }) => ({ profile: await getProfile(locals.user!.id) });

export const actions = {
	profile: action(async (data, { locals }) => {
		const input = parse(
			{ name: required, email: z.email('Adresse e-mail invalide.'), currentPassword: secret },
			data
		);
		await updateProfile(locals.user!.id, input);
		return { done: 'Profil enregistré.' };
	}),
	password: action(async (data, { locals, cookies }) => {
		const { current } = parse(
			{ current: secret.refine((value) => value, 'Ce champ est obligatoire.') },
			data
		);
		const password = confirmedPassword(data);
		await changeOwnPassword(locals.user!.id, current, password, cookies.get(sessionCookie));
		return { done: 'Mot de passe modifié. Vos autres connexions ont été fermées.' };
	})
};
