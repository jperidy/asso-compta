import { z } from 'zod';
import { accessAreas } from '#lib/domain/apps';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import { inviteByLink, inviteUser } from '#lib/server/services/users';

export const load = async () => ({ mailReady: await isMailConfigured() });

const readInvitation = (data: FormData) => ({
	input: parse({ name: required, email: z.email('Adresse invalide.') }, data),
	access: Object.fromEntries(accessAreas.map(({ id }) => [id, String(data.get(`app-${id}`) ?? '')]))
});

export const actions = {
	link: action(async (data, { url }) => {
		const { input, access } = readInvitation(data);
		const link = await inviteByLink({ ...input, access }, url.origin);
		return { link, done: `Compte créé pour ${input.email}. Transmettez-lui le lien.` };
	}),
	mail: action(async (data, { url, cookies }) => {
		const { input, access } = readInvitation(data);
		await inviteUser({ ...input, access }, url.origin);
		redirectWith(cookies, '/reglages/utilisateurs', `Invitation envoyée à ${input.email}.`);
	})
};
