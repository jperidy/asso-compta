import { redirect } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { action } from '#lib/server/forms';
import { completeSetup, isSetupComplete, organizationView } from '#lib/server/organization';
import * as forms from '#lib/server/organization-form';

const steps = ['association', 'documents', 'logo', 'email', 'numerotation'] as const;
type Step = (typeof steps)[number];

const required = (o: Awaited<ReturnType<typeof organizationView>>) => ({
	association: Boolean(o.address && o.zipCode && o.city && o.email),
	documents: Boolean(o.vatMention && o.paymentTerms)
});

const next = (step: Step) => {
	const following = steps[steps.indexOf(step) + 1];
	return following ? `/bienvenue?etape=${following}` : '/bienvenue?etape=fin';
};

export const load = async ({ url }) => {
	if (await isSetupComplete()) redirect(303, '/');
	const organization = await organizationView();
	const wanted = url.searchParams.get('etape') ?? 'association';
	const done = required(organization);
	let step = ([...steps, 'fin'].includes(wanted) ? wanted : 'association') as Step | 'fin';
	if (step !== 'association' && !done.association) step = 'association';
	return { organization, step, year: today().slice(0, 4) };
};

const save = (step: Step, handler: (data: FormData) => Promise<void>) =>
	action(async (data) => {
		await handler(data);
		redirect(303, next(step));
	});

export const actions = {
	association: save('association', forms.saveIdentity),
	documents: save('documents', forms.saveDocuments),
	logo: save('logo', forms.saveLogo),
	email: save('email', forms.saveMail),
	numerotation: save('numerotation', forms.saveNumbering),
	finish: action(async () => {
		const done = required(await organizationView());
		if (!done.association || !done.documents) redirect(303, '/bienvenue');
		await completeSetup();
		redirect(303, '/');
	})
};
