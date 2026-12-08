import { paginate } from '#lib/domain/pages';
import { matchesText } from '#lib/domain/search';
import { listEquipment, pendingPurchases } from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const family = url.searchParams.get('famille') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const all = await listEquipment();
	const found = all.filter(
		(item) =>
			(state === 'tous' || (state ? item.state === state : item.state !== 'DISPOSED')) &&
			(!family || item.family === family) &&
			matchesText(search, item.name, item.family, item.reference, item.serialNumber, item.location)
	);
	const pages = paginate(found, Number(url.searchParams.get('page')));
	return {
		search,
		family,
		state,
		total: all.length,
		pages,
		families: [...new Set(all.map((item) => item.family).filter(Boolean))],
		valueCents: found.reduce((sum, item) => sum + item.valueCents, 0),
		netCents: found.reduce((sum, item) => sum + item.netCents, 0),
		count: found.reduce((sum, item) => sum + item.quantity, 0),
		records: found.length,
		due: all.filter((item) => item.due),
		pending: await pendingPurchases()
	};
};
