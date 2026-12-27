import { z } from 'zod';
import { checkbox, parse, text } from './forms';

export function readSender(data: FormData) {
	const { who, mailboxPassword, ...sender } = parse(
		{
			name: text,
			email: text,
			replyTo: text,
			mailboxPassword: z.string().max(500).default(''),
			forgetPassword: checkbox,
			who: z.enum(['all', 'chosen'], 'Choisissez qui peut utiliser cette adresse.')
		},
		data
	);
	return {
		...sender,
		password: mailboxPassword,
		restricted: who === 'chosen',
		userIds: data.getAll('userId').map(Number)
	};
}

/** `checked` is null when no password was given, false when the server could not be asked */
export const passwordNote = (checked: boolean | null) =>
	checked === null
		? ''
		: checked
			? ' Le serveur accepte son mot de passe.'
			: ' Son mot de passe n’a pas pu être vérifié : envoyez un test.';
