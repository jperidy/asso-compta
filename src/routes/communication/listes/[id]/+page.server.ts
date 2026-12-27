import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { listOr404 } from '#lib/server/list-form';
import { writeToList } from '#lib/server/services/mail-campaign';
import { removeFromMailingList } from '#lib/server/services/mail-lists';

export const load = async ({ params }) => ({ list: await listOr404(params.id) });

export const actions = {
	write: action(async (_data, { cookies, params, locals }) => {
		const list = await listOr404(params.id);
		const campaign = await writeToList(locals.user!.id, list.id);
		redirectWith(
			cookies,
			`/communication/${campaign.id}`,
			`Brouillon créé pour la liste « ${list.name} ».`
		);
	}),
	remove: action(async (data, { cookies, params }) => {
		await removeFromMailingList(Number(params.id), parse({ id }, data).id);
		redirectWith(cookies, `/communication/listes/${params.id}`, 'Retiré de la liste.');
	})
};
