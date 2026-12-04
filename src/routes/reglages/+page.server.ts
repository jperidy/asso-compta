import { action } from '#lib/server/forms';
import { organizationView } from '#lib/server/organization';
import { saveIdentity, saveLogo } from '#lib/server/organization-form';

export const load = async () => ({ organization: await organizationView() });

export const actions = {
	identity: action(async (data) => {
		await saveIdentity(data);
		return { done: 'Réglages enregistrés.' };
	}),
	logo: action(async (data) => {
		await saveLogo(data);
		return { done: 'Logo enregistré.' };
	})
};
