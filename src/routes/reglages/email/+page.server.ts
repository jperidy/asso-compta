import { action } from '#lib/server/forms';
import { organizationView } from '#lib/server/organization';
import { saveMail, testMail } from '#lib/server/organization-form';
import { isMailConfigured } from '#lib/server/services/mail';

export const load = async () => ({
	organization: await organizationView(),
	configured: await isMailConfigured()
});

export const actions = {
	save: action(async (data) => {
		await saveMail(data);
		return { done: 'Réglages e-mail enregistrés.' };
	}),
	test: action(async (_, { locals }) => {
		await testMail(locals.user!.email);
		return { done: `Message de test envoyé à ${locals.user!.email}.` };
	})
};
