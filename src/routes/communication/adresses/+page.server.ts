import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import { listPath } from '#lib/domain/mail-address';
import {
	addressCounts,
	blockReason,
	confirmAddress,
	listAddresses,
	listNameDoubts,
	recheckAddresses,
	type AddressFilter
} from '#lib/server/services/mail-address';

const filters: AddressFilter[] = ['all', 'held', 'suspect', 'error', 'unsubscribed'];

export const load = async ({ url }) => {
	const wanted = url.searchParams.get('filtre') ?? '';
	const doubts = await listNameDoubts();
	const counts = { ...(await addressCounts()), name: doubts.length };
	if (wanted === 'name')
		return {
			filter: 'name' as const,
			counts,
			rows: doubts.map(({ address, name, suggestion }) => ({
				id: address.id,
				email: address.email,
				reason: suggestion,
				note: name,
				by: '',
				unsubscribed: false,
				confirmable: true
			}))
		};
	const filter = filters.find((f) => f === wanted) ?? 'all';
	const rows = await listAddresses(filter);
	return {
		filter,
		counts,
		rows: rows.map((a) => ({
			id: a.id,
			email: a.email,
			reason: blockReason(a),
			note: a.heldNote || a.statusReason,
			by: a.heldBy || a.statusBy,
			unsubscribed: a.status === 'UNSUBSCRIBED',
			confirmable: a.status !== 'UNSUBSCRIBED' && a.status !== 'COMPLAINED'
		}))
	};
};

export const actions = {
	recheck: action(async (_data, { cookies }) => {
		const { checked, doubtful } = await recheckAddresses();
		redirectWith(
			cookies,
			'/communication/adresses',
			`${checked} adresse${checked > 1 ? 's' : ''} vérifiée${checked > 1 ? 's' : ''} : ${
				doubtful
					? `${doubtful} nouvelle${doubtful > 1 ? 's' : ''} à surveiller.`
					: 'rien de nouveau à surveiller.'
			}`
		);
	}),
	confirm: action(async (data, { cookies }) => {
		await confirmAddress(parse({ id }, data).id);
		// Back to the same list, to go through it one after the other
		redirectWith(cookies, listPath(data.get('filtre')), 'Adresse déclarée bonne.');
	})
};
