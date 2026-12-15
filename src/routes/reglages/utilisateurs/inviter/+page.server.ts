import { z } from 'zod';
import { platformApps } from '#lib/domain/apps';
import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { isMailConfigured } from '#lib/server/services/mail';
import { inviteUser } from '#lib/server/services/users';

export const load = async () => ({ mailReady: await isMailConfigured() });

export const actions = {
	default: action(async (data, { url, cookies }) => {
		const input = parse({ name: required, email: z.email('Adresse invalide.') }, data);
		const access = Object.fromEntries(
			platformApps.map(({ id }) => [id, String(data.get(`app-${id}`) ?? '')])
		);
		await inviteUser({ ...input, access }, url.origin);
		redirectWith(cookies, '/reglages/utilisateurs', `Invitation envoyée à ${input.email}.`);
	})
};
