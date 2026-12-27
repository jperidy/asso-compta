import { redirectWith } from '#lib/server/flash';
import { action, parse, required } from '#lib/server/forms';
import { listOr404 } from '#lib/server/list-form';
import { deleteMailingList, renameMailingList } from '#lib/server/services/mail-lists';

export const load = async ({ params }) => ({ list: await listOr404(params.id) });

export const actions = {
	rename: action(async (data, { cookies, params }) => {
		await renameMailingList(Number(params.id), parse({ name: required }, data).name);
		redirectWith(cookies, `/communication/listes/${params.id}`, 'Liste renommée.');
	}),
	delete: action(async (_data, { cookies, params }) => {
		await deleteMailingList(Number(params.id));
		redirectWith(cookies, '/communication/listes', 'Liste supprimée.');
	})
};
