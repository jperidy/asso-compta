import { redirectWith } from '#lib/server/flash';
import { action } from '#lib/server/forms';
import { readAgreement } from '#lib/server/agreement-form';
import { createAgreement } from '#lib/server/services/agreements';
import { listFunders } from '#lib/server/services/budget';
import { listAgreementContacts } from '#lib/server/services/directory';

export const load = async () => ({
	contacts: await listAgreementContacts(),
	funders: await listFunders()
});

export const actions = {
	default: action(async (data, { cookies }) => {
		const agreement = await createAgreement(readAgreement(data));
		redirectWith(cookies, `/conventions/${agreement.id}`, 'Convention enregistrée.');
	})
};
