import { error } from '@sveltejs/kit';
import { platformApps } from '#lib/domain/apps';
import { redirectWith } from '#lib/server/flash';
import { action, checkbox, parse } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import { listUsers, sendPasswordLink, updateUser } from '#lib/server/services/users';

export const load = async ({ params }) => {
	const account = (await listUsers()).find((u) => u.id === Number(params.id));
	if (!account) error(404, 'Utilisateur introuvable.');
	return { account, mailReady: await isMailConfigured() };
};

export const actions = {
	resend: action(async (_, { params, url, cookies }) => {
		await sendPasswordLink(Number(params.id), 'invitation', url.origin);
		redirectWith(cookies, '/reglages/utilisateurs', 'Invitation renvoyée.');
	}),
	update: action(async (data, { params, cookies }) => {
		const input = parse({ active: checkbox }, data);
		const chosen = Object.fromEntries(
			platformApps.map(({ id }) => [id, String(data.get(`app-${id}`) ?? '')])
		);
		await updateUser(Number(params.id), input.active, chosen);
		redirectWith(cookies, '/reglages/utilisateurs', 'Utilisateur mis à jour.');
	})
};
