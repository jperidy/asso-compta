import { error } from '@sveltejs/kit';
import { today } from '#lib/domain/dates';
import { inGroup, summary, unclassified } from '#lib/server/inventory-groups';
import { classification, listEquipment, upcomingOperations } from '#lib/server/services/inventory';

async function named(key: string) {
	if (key === unclassified) return { name: 'Non classé', category: null };
	for (const category of await classification()) {
		if (key === `n${category.id}`) {
			return {
				name: `${category.name} : autres, sans flotte`,
				category: { id: category.id, name: category.name }
			};
		}
		if (key === `c${category.id}`) return { name: category.name, category: null };
		const fleet = category.fleets.find((each) => key === `f${each.id}`);
		if (fleet) return { name: fleet.name, category: { id: category.id, name: category.name } };
	}
	error(404, 'Catégorie ou flotte introuvable.');
}

export const load = async ({ params }) => {
	const group = await named(params.key);
	const now = today();
	const [all, operations] = await Promise.all([listEquipment(now), upcomingOperations(now)]);
	const items = all.filter(inGroup(params.key));
	const ids = new Set(items.map((item) => item.id));
	const listed = items.filter((item) => item.state !== 'DISPOSED');
	return {
		key: params.key,
		...group,
		today: now,
		// Parts read on their object
		items: listed.filter((item) => !item.parentId || !ids.has(item.parentId)),
		operations: operations.filter((operation) => ids.has(operation.equipmentId)),
		whole: summary(items, operations, now)
	};
};
