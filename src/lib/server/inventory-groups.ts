import {
	acquisitionYears,
	classKey,
	countKinds,
	countOperations,
	type Operation
} from '#lib/domain/inventory';
import { costsOfGroup } from './services/allocations';
import {
	classification,
	listAssemblies,
	listEquipment,
	upcomingOperations
} from './services/inventory';

type Item = Awaited<ReturnType<typeof listEquipment>>[number];
type Placed = { categoryId: number | null; fleetId: number | null };

export const unclassified = 'sans';

/** `n1`: what a category holds outside its fleets */
const loose = (key: string) => key.startsWith('n');

/** `c1` a category with its fleets, `f2` a fleet, `sans` what is not classified */
export const inGroup = (key: string) => (item: Placed) =>
	key === unclassified
		? !item.categoryId
		: loose(key)
			? `n${item.categoryId}` === key && !item.fleetId
			: key.startsWith('c')
				? `c${item.categoryId}` === key
				: classKey(item) === key;

/** What a group holds, records which left the park aside */
export function summary(items: Item[], operations: Operation[], today: string) {
	const present = items.filter((item) => item.state !== 'DISPOSED');
	const ids = new Set(present.map((item) => item.id));
	return {
		objects: present.length,
		kinds: countKinds(present),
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
	const rows = (await classification()).flatMap((category) => {
		const fleets = category.fleets.map((fleet) => row(`f${fleet.id}`, fleet.name, true));
		const others = fleets.length
			? [row(`n${category.id}`, 'Autres, sans parc', true)].filter((each) => each.objects)
			: [];
		return [row(`c${category.id}`, category.name, false), ...fleets, ...others];
	});
	const rest = row(unclassified, 'Non classé', false);
	return rest.objects ? [...rows, rest] : rows;
}

type Assembly = Awaited<ReturnType<typeof listAssemblies>>[number];

/** What each ensemble holds, at any depth, records which left the park aside */
export function assemblyFigures(assemblies: Pick<Assembly, 'id' | 'parentId'>[], items: Item[]) {
	const present = items.filter((item) => item.state !== 'DISPOSED');
	const direct = new Map<number, Item[]>();
	for (const item of present) {
		if (item.assemblyId)
			direct.set(item.assemblyId, [...(direct.get(item.assemblyId) ?? []), item]);
	}
	const figures = new Map<number, { records: number; valueCents: number; netCents: number }>();
	const visit = (id: number): Item[] => {
		const held = [
			...(direct.get(id) ?? []),
			...assemblies.filter((each) => each.parentId === id).flatMap((each) => visit(each.id))
		];
		figures.set(id, {
			records: held.length,
			valueCents: held.reduce((sum, item) => sum + item.valueCents, 0),
			netCents: held.reduce((sum, item) => sum + item.netCents, 0)
		});
		return held;
	};
	for (const assembly of assemblies) if (!figures.has(assembly.id)) visit(assembly.id);
	return figures;
}

/** An ensemble: where it is, what it holds, and the figures of everything inside */
export async function assemblyPage(id: number, now: string) {
	const [assemblies, all, operations] = await Promise.all([
		listAssemblies(),
		listEquipment(now),
		upcomingOperations(now)
	]);
	const assembly = assemblies.find((each) => each.id === id);
	if (!assembly) return null;
	const below = new Set([id]);
	for (const each of assemblies) {
		// The list is by name: chains tell which ensembles are below this one
		if (each.chain.some((link) => link.id === id)) below.add(each.id);
	}
	const items = all.filter((item) => item.assemblyId !== null && below.has(item.assemblyId));
	const ids = new Set(items.map((item) => item.id));
	const figures = assemblyFigures(assemblies, all);
	return {
		assembly,
		today: now,
		members: all.filter((item) => item.assemblyId === id && item.state !== 'DISPOSED'),
		children: assemblies
			.filter((each) => each.parentId === id)
			.map((each) => ({ ...each, ...figures.get(each.id)! })),
		operations: operations.filter((operation) => ids.has(operation.equipmentId)),
		whole: summary(items, operations, now),
		costs: await costsOfGroup([...ids])
	};
}
