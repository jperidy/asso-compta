import { redirectWith } from '#lib/server/flash';
import { action, cameFrom } from '#lib/server/forms';
import { readAgreement } from '#lib/server/agreement-form';
import { agreementOr404 } from '#lib/server/agreement-page';
import { deleteAgreement, setCancelled, updateAgreement } from '#lib/server/services/agreements';
import { listFunders } from '#lib/server/services/budget';
import { listAgreementContacts } from '#lib/server/services/directory';

export const load = async ({ params }) => ({
	agreement: await agreementOr404(params.id),
	contacts: await listAgreementContacts(),
	funders: await listFunders()
});

export const actions = {
	update: action(async (data, { params, cookies }) => {
		await updateAgreement(Number(params.id), readAgreement(data));
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Convention mise à jour.');
	}),
	cancel: action(async (data, { params, cookies }) => {
		await setCancelled(Number(params.id), true);
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Convention résiliée.');
	}),
	reopen: action(async (data, { params, cookies }) => {
		await setCancelled(Number(params.id), false);
		redirectWith(cookies, cameFrom(data, `/conventions/${params.id}`), 'Convention rouverte.');
	}),
	delete: action(async (_, { params, cookies }) => {
		await deleteAgreement(Number(params.id));
		redirectWith(cookies, '/conventions', 'Convention supprimée.');
	})
};
