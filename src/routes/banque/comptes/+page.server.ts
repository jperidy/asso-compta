import { redirectWith } from '#lib/server/flash';
import { action, id, parse, required } from '#lib/server/forms';
import { overview, renameAccount } from '#lib/server/services/bank';

export const load = async () => ({ accounts: (await overview()).accounts });

export const actions = {
	default: action(async (data, { cookies }) => {
		const { account, name } = parse({ account: id, name: required }, data);
		await renameAccount(account, name);
		redirectWith(cookies, '/banque', 'Compte renommé.');
	})
};
