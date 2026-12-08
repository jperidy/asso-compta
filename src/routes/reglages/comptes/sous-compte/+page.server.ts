import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { addAccount } from '#lib/server/services/directory';

export const actions = {
	default: action(async (data, { cookies }) => {
		const { code, label } = parse({ code: required, label: required }, data);
		await addAccount(code, label);
		redirectWith(cookies, '/reglages/comptes', 'Compte ajouté.');
	})
};
