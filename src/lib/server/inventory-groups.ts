import { acquisitionYears, classKey, countOperations, type Operation } from '#lib/domain/inventory';
import { classification, type listEquipment } from './services/inventory';

type Item = Awaited<ReturnType<typeof listEquipment>>[number];

export const unclassified = 'sans';

/** `c1` a category with its fleets, `f2` a fleet, `sans` what is not classified */
export const inGroup = (key: string) => (item: Item) =>
	key === unclassified
		? !item.categoryId
		: key.startsWith('c')
			? `c${item.categoryId}` === key
			: classKey(item) === key;

/** What a group holds, records which left the park aside */
export function summary(items: Item[], operations: Operation[], today: string) {
	const present = items.filter((item) => item.state !== 'DISPOSED');
	const ids = new Set(present.map((item) => item.id));
	return {
		objects: present.filter((item) => !item.parentId).length,
		valueCents: present.reduce((sum, item) => sum + item.valueCents, 0),
		netCents: present.reduce((sum, item) => sum + item.netCents, 0),
		acquired: acquisitionYears(present.map((item) => item.acquisitionDate)),
		todo: countOperations(
			operations.filter((operation) => ids.has(operation.equipmentId)),
			today
		)
	};
}

/** Categories, each followed by its fleets */
export async function overview(items: Item[], operations: Operation[], today: string) {
	const row = (key: string, name: string, fleet: boolean) => ({
		key,
		name,
		fleet,
		...summary(items.filter(inGroup(key)), operations, today)
	});
	const rows = (await classification()).flatMap((category) => [
		row(`c${category.id}`, category.name, false),
		...category.fleets.map((fleet) => row(`f${fleet.id}`, fleet.name, true))
	]);
	const rest = row(unclassified, 'Non classé', false);
	return rest.objects ? [...rows, rest] : rows;
}
