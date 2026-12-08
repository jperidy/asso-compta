import { classKey } from '#lib/domain/inventory';
import { paginate } from '#lib/domain/pages';
import { matchesText } from '#lib/domain/search';
import {
	classChoices,
	classification,
	listEquipment,
	pendingPurchases
} from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const choice = url.searchParams.get('classement') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const all = await listEquipment();
	const inClass = (item: (typeof all)[number]) =>
		!choice ||
		(choice.startsWith('c') ? `c${item.categoryId}` === choice : classKey(item) === choice);
	const found = all.filter(
		(item) =>
			(state === 'tous' || (state ? item.state === state : item.state !== 'DISPOSED')) &&
			inClass(item) &&
			matchesText(
				search,
				item.name,
				item.category?.name ?? '',
				item.fleet?.name ?? '',
				item.reference,
				item.serialNumber,
				item.location
			)
	);
	// A part is read on its object, unless it is searched for or the object is filtered out
	const listed = new Set(found.map((item) => item.id));
	const rows = found.filter((item) => search || !item.parentId || !listed.has(item.parentId));
	const pages = paginate(rows, Number(url.searchParams.get('page')));

	const present = all.filter((item) => item.state !== 'DISPOSED');
	const totals = (items: typeof present) => ({
		objects: items.filter((item) => !item.parentId).length,
		valueCents: items.reduce((sum, item) => sum + item.valueCents, 0)
	});
	const overview = (await classification()).map((category) => ({
		key: `c${category.id}`,
		name: category.name,
		...totals(present.filter((item) => item.categoryId === category.id)),
		fleets: category.fleets.map((fleet) => ({
			key: `f${fleet.id}`,
			name: fleet.name,
			...totals(present.filter((item) => item.fleetId === fleet.id))
		}))
	}));

	return {
		search,
		choice,
		state,
		total: all.length,
		pages,
		overview,
		classes: (await classChoices()).filter(([value]) => value),
		valueCents: found.reduce((sum, item) => sum + item.valueCents, 0),
		netCents: found.reduce((sum, item) => sum + item.netCents, 0),
		count: found.reduce((sum, item) => sum + item.quantity, 0),
		records: found.length,
		due: all.filter((item) => item.due),
		pending: await pendingPurchases()
	};
};
