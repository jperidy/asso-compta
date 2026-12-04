import { z } from 'zod';
import { action, checkbox, id, parse, required } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import { inviteUser, listUsers, sendPasswordLink, updateUser } from '#lib/server/services/users';

const role = z.enum(['ADMIN', 'EDITOR', 'VIEWER']);

export const load = async () => ({
	users: await listUsers(),
	mailReady: await isMailConfigured()
});

export const actions = {
	invite: action(async (data, { url }) => {
		const input = parse({ name: required, email: z.email('Adresse invalide.'), role }, data);
		await inviteUser(input, url.origin);
		return { done: `Invitation envoyée à ${input.email}.` };
	}),
	resend: action(async (data, { url }) => {
		const { user } = parse({ user: id }, data);
		await sendPasswordLink(user, 'invitation', url.origin);
		return { done: 'Invitation renvoyée.' };
	}),
	update: action(async (data) => {
		const input = parse({ user: id, role, active: checkbox }, data);
		await updateUser(input.user, input.role, input.active);
		return { done: 'Utilisateur mis à jour.' };
	})
};
