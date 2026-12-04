import { z } from 'zod';
import { action, parse } from '#lib/server/forms';
import { requestPasswordReset } from '#lib/server/services/users';

export const actions = {
	default: action(async (data, { url }) => {
		const { email } = parse({ email: z.email('Adresse e-mail invalide.') }, data);
		// Not awaited: the response time must not reveal whether the account exists
		requestPasswordReset(email, url.origin).catch((error) => console.error(error));
		return {
			done: 'Si un compte correspond à cette adresse, un e-mail vient d’être envoyé.'
		};
	})
};
