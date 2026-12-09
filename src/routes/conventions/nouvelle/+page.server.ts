import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readAgreement } from '#lib/server/agreement-form';
import { createAgreement } from '#lib/server/services/agreements';
import { listContacts } from '#lib/server/services/directory';

export const load = async () => ({ contacts: await listContacts() });

export const actions = {
	default: action(async (data, { cookies }) => {
		const agreement = await createAgreement(readAgreement(data));
		redirectWith(cookies, `/conventions/${agreement.id}`, 'Convention enregistrée.');
	})
};
