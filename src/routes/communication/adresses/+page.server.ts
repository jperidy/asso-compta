import { redirectWith } from '#lib/server/flash';
import { action, id, parse } from '#lib/server/forms';
import {
	addressCounts,
	blockReason,
	confirmAddress,
	listAddresses,
	type AddressFilter
} from '#lib/server/services/mail-address';

const filters: AddressFilter[] = ['all', 'held', 'suspect', 'error', 'unsubscribed'];

export const load = async ({ url }) => {
	const wanted = url.searchParams.get('filtre') ?? '';
	const filter = filters.find((f) => f === wanted) ?? 'all';
	const rows = await listAddresses(filter);
	return {
		filter,
		counts: await addressCounts(),
		rows: rows.map((a) => ({
			id: a.id,
			email: a.email,
			status: a.status,
			reason: blockReason(a),
			note: a.heldNote || a.statusReason,
			by: a.heldBy || a.statusBy,
			unsubscribed: a.status === 'UNSUBSCRIBED',
			held: Boolean(a.heldAt),
			confirmable: a.status !== 'UNSUBSCRIBED' && a.status !== 'COMPLAINED'
		}))
	};
};

export const actions = {
	confirm: action(async (data, { cookies }) => {
		await confirmAddress(parse({ id }, data).id);
		redirectWith(cookies, '/communication/adresses', 'Adresse déclarée bonne.');
	})
};
