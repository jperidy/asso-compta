import { paginate } from '#lib/domain/pages';
import { matchesText } from '#lib/domain/search';
import { inGroup } from '#lib/server/inventory-groups';
import { classChoices, listEquipment } from '#lib/server/services/inventory';

export const load = async ({ url }) => {
	const search = url.searchParams.get('q') ?? '';
	const choice = url.searchParams.get('classement') ?? '';
	const state = url.searchParams.get('etat') ?? '';
	const all = await listEquipment();
	const found = all.filter(
		(item) =>
			(state === 'tous' || (state ? item.state === state : item.state !== 'DISPOSED')) &&
			(!choice || inGroup(choice)(item)) &&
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
	return {
		search,
		choice,
		state,
		pages: paginate(found, Number(url.searchParams.get('page'))),
		classes: (await classChoices()).filter(([value]) => value),
		records: found.length,
		count: found.reduce((sum, item) => sum + item.quantity, 0)
	};
};
