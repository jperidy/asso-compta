import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { activePurchase } from '#lib/server/purchase-page';
import { operationsFor, reconcile, undo } from '#lib/server/services/bank';

export const load = async ({ params, url }) => {
	const purchase = await activePurchase(params.id);
	const search = url.searchParams.get('recherche') ?? '';
	return { purchase, search, bank: await operationsFor(purchase, search) };
};

export const actions = {
	link: action(async (data, { params, cookies }) => {
		const { line } = parse({ line: id }, data);
		await reconcile(line, [`purchase:${Number(params.id)}`], true);
		redirectWith(cookies, `/depenses/${params.id}`, 'Dépense justifiée par l’opération bancaire.');
	}),
	unlink: action(async (data, { params, cookies }) => {
		const { line } = parse({ line: id }, data);
		await undo(line);
		redirectWith(cookies, `/depenses/${params.id}`, 'Association annulée.');
	})
};
