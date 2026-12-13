import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { areas } from '#lib/domain/permissions';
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
		const input = parse(
			{ role: z.enum(['ADMIN', 'EDITOR', 'VIEWER', 'ACCOUNTANT', 'STAFF']), active: checkbox },
			data
		);
		const chosen = Object.fromEntries(
			areas.map(({ id }) => [id, String(data.get(`area-${id}`) ?? '')])
		);
		await updateUser(Number(params.id), input.role, input.active, chosen);
		redirectWith(cookies, '/reglages/utilisateurs', 'Utilisateur mis à jour.');
	})
};
