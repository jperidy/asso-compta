import type { EquipmentState } from './inventory';

/**
 * The inventory as a tree: the establishment, its families (categories), their parks (fleets), then
 * the equipment. An « ensemble » is a named grouping of equipment, which may hold other ensembles
 * down to `maxAssemblyDepth` levels; it has no value of its own, what it holds adds up.
 */
export type GraphKind = 'root' | 'category' | 'fleet' | 'unclassified' | 'assembly' | 'equipment';

export const maxAssemblyDepth = 3;

export interface GraphNode {
	/** `root`, `c3` a category, `f5` a fleet, `a7` an assembly, `e12` a record, `sans` what is not classified */
	key: string;
	kind: GraphKind;
	id: number | null;
	name: string;
	parentKey: string | null;
	state: EquipmentState | null;
	/** What asks for attention on a record: a due date or a planned operation */
	attention: 'late' | 'soon' | null;
	/** Date of the next check or expiry, when there is one */
	dueDate: string;
	valueCents: number;
	netCents: number;
}

export type Tree = ReadonlyMap<string, GraphNode>;

export interface GraphSource {
	rootName: string;
	categories: { id: number; name: string; fleets: { id: number; name: string }[] }[];
	assemblies: {
		id: number;
		name: string;
		categoryId: number | null;
		fleetId: number | null;
		parentId: number | null;
	}[];
	items: {
		id: number;
		name: string;
		categoryId: number | null;
		fleetId: number | null;
		assemblyId: number | null;
		state: EquipmentState;
		attention: 'late' | 'soon' | null;
		dueDate: string;
		valueCents: number;
		netCents: number;
	}[];
}

const blank = { state: null, attention: null, dueDate: '', valueCents: 0, netCents: 0 } as const;

/**
 * Every node of the inventory. Records which left the park are left out, unless asked for: the page
 * then shows or hides them without asking the server again (see `inPark`).
 */
export function buildGraph(
	{ rootName, categories, assemblies, items }: GraphSource,
	{ keepLeft = false } = {}
): GraphNode[] {
	const nodes: GraphNode[] = [
		{ ...blank, key: 'root', kind: 'root', id: null, name: rootName, parentKey: null }
	];
	for (const category of categories) {
		nodes.push({
			...blank,
			key: `c${category.id}`,
			kind: 'category',
			id: category.id,
			name: category.name,
			parentKey: 'root'
		});
		for (const fleet of category.fleets) {
			nodes.push({
				...blank,
				key: `f${fleet.id}`,
				kind: 'fleet',
				id: fleet.id,
				name: fleet.name,
				parentKey: `c${category.id}`
			});
		}
	}
	const present = keepLeft ? items : items.filter((item) => item.state !== 'DISPOSED');
	const assemblyIds = new Set(assemblies.map((assembly) => assembly.id));
	const placed = (item: { fleetId: number | null; categoryId: number | null }) =>
		item.fleetId ? `f${item.fleetId}` : item.categoryId ? `c${item.categoryId}` : 'sans';
	const inside = (item: { assemblyId: number | null }) =>
		item.assemblyId !== null && assemblyIds.has(item.assemblyId);
	if (
		present.some((item) => !inside(item) && placed(item) === 'sans') ||
		assemblies.some((assembly) => !assembly.parentId && placed(assembly) === 'sans')
	) {
		nodes.push({
			...blank,
			key: 'sans',
			kind: 'unclassified',
			id: null,
			name: 'Non classé',
			parentKey: 'root'
		});
	}
	for (const assembly of assemblies) {
		nodes.push({
			...blank,
			key: `a${assembly.id}`,
			kind: 'assembly',
			id: assembly.id,
			name: assembly.name,
			parentKey:
				assembly.parentId && assemblyIds.has(assembly.parentId)
					? `a${assembly.parentId}`
					: placed(assembly)
		});
	}
	for (const item of present) {
		nodes.push({
			key: `e${item.id}`,
			kind: 'equipment',
			id: item.id,
			name: item.name,
			parentKey: inside(item) ? `a${item.assemblyId}` : placed(item),
			state: item.state,
			attention: item.attention,
			dueDate: item.dueDate,
			valueCents: item.valueCents,
			netCents: item.netCents
		});
	}
	return nodes;
}

/**
 * The nodes without what left the park. An ensemble whose equipment all left goes with them, and
 * « Non classé » goes when nothing is left in it.
 */
export function inPark(nodes: GraphNode[]): GraphNode[] {
	if (!nodes.some((node) => node.state === 'DISPOSED')) return nodes;
	const kept = nodes.filter((node) => node.state !== 'DISPOSED');
	const byKey = new Map(nodes.map((node) => [node.key, node]));
	const had = new Set<string>();
	const has = new Set<string>();
	const climb = (into: Set<string>, from: string | null) => {
		for (let key = from; key && !into.has(key);) {
			into.add(key);
			key = byKey.get(key)?.parentKey ?? null;
		}
	};
	for (const node of nodes) if (node.kind === 'equipment') climb(had, node.parentKey);
	for (const node of kept) if (node.kind === 'equipment') climb(has, node.parentKey);
	const live = kept.filter(
		(node) => node.kind !== 'assembly' || has.has(node.key) || !had.has(node.key)
	);
	const parents = new Set(live.map((node) => node.parentKey));
	return live.filter((node) => node.kind !== 'unclassified' || parents.has(node.key));
}

export const toTree = (nodes: GraphNode[]): Tree => new Map(nodes.map((node) => [node.key, node]));

const rank: Record<GraphKind, number> = {
	root: 0,
	category: 1,
	unclassified: 2,
	fleet: 3,
	assembly: 4,
	equipment: 5
};

/** Children of every node, sorted; a tree is never changed, so it is worked out once per tree */
const indexes = new WeakMap<Tree, Map<string, GraphNode[]>>();

function indexOf(tree: Tree) {
	let index = indexes.get(tree);
	if (!index) {
		index = new Map();
		for (const node of tree.values()) {
			if (node.parentKey) index.set(node.parentKey, [...(index.get(node.parentKey) ?? []), node]);
		}
		for (const kids of index.values()) {
			kids.sort((a, b) => rank[a.kind] - rank[b.kind] || a.name.localeCompare(b.name, 'fr'));
		}
		indexes.set(tree, index);
	}
	return index;
}

export const childrenOf = (tree: Tree, key: string) => indexOf(tree).get(key) ?? [];

/** One name per column: the establishment, families, parks, three levels of ensembles, equipment */
export const levelNames = [
	'Établissement',
	'Famille',
	'Parc',
	'Ensemble',
	'Ensemble',
	'Ensemble',
	'Équipement'
] as const;
export const levelPlurals = [
	'',
	'Familles',
	'Parcs',
	'Ensembles',
	'Ensembles',
	'Ensembles',
	'Équipements'
] as const;

/** Column of the equipment, always the last */
export const equipmentColumn = 2 + maxAssemblyDepth + 1;

/** Ensembles above a node, itself included when it is one: 1 for an ensemble directly in a park */
function assemblyLevel(tree: Tree, node: GraphNode) {
	let level = 0;
	for (let each: GraphNode | undefined = node; each; each = tree.get(each.parentKey ?? '')) {
		if (each.kind === 'assembly') level += 1;
	}
	return level;
}

/** Levels of ensembles at or under a node, itself included when it is one */
function assemblyHeight(tree: Tree, key: string): number {
	const node = tree.get(key);
	const below = Math.max(0, ...childrenOf(tree, key).map((kid) => assemblyHeight(tree, kid.key)));
	return node?.kind === 'assembly' ? below + 1 : below;
}

/** Column of a node: 0 the establishment, 1 families, 2 parks, 3 to 5 ensembles, 6 equipment */
export function columnOf(tree: Tree, node: GraphNode) {
	if (node.kind === 'root') return 0;
	if (node.kind === 'category' || node.kind === 'unclassified') return 1;
	if (node.kind === 'fleet') return 2;
	if (node.kind === 'assembly') return 2 + assemblyLevel(tree, node);
	return equipmentColumn;
}

/** The family of a node, or null for the establishment itself */
export function familyOf(tree: Tree, key: string) {
	let node = tree.get(key);
	while (node && node.kind !== 'category' && node.kind !== 'unclassified') {
		node = node.parentKey ? tree.get(node.parentKey) : undefined;
	}
	return node ?? null;
}

export function pathOf(tree: Tree, key: string) {
	const names: string[] = [];
	for (let node = tree.get(key); node && node.kind !== 'root';) {
		names.unshift(node.name);
		node = node.parentKey ? tree.get(node.parentKey) : undefined;
	}
	return names.join(' › ');
}

/** Why a node cannot go under a target, or null when it can */
export function whyNot(tree: Tree, key: string, to: string) {
	const node = tree.get(key);
	const target = tree.get(to);
	if (!node || !target) return 'Cet élément n’existe plus.';
	if (node.parentKey === to) return 'C’est déjà là.';
	if (node.kind === 'fleet') {
		return target.kind === 'category' ? null : 'Un parc se range dans une famille.';
	}
	if (node.kind !== 'equipment' && node.kind !== 'assembly')
		return 'Cet élément ne se déplace pas.';
	if (target.kind === 'category' || target.kind === 'fleet' || target.kind === 'unclassified') {
		return null;
	}
	if (target.kind !== 'assembly') return 'Ce déplacement n’est pas possible.';
	for (let above: GraphNode | undefined = target; above; above = tree.get(above.parentKey ?? '')) {
		if (above.key === key) return 'Un ensemble ne se range pas dans lui-même.';
	}
	if (node.kind === 'assembly') {
		const levels = assemblyLevel(tree, target) + assemblyHeight(tree, key);
		if (levels > maxAssemblyDepth) {
			return `Les ensembles se rangent sur ${maxAssemblyDepth} niveaux au plus.`;
		}
	} else if (assemblyLevel(tree, target) > maxAssemblyDepth) {
		return `Les ensembles se rangent sur ${maxAssemblyDepth} niveaux au plus.`;
	}
	return null;
}

export const targetsFor = (tree: Tree, key: string) =>
	[...tree.values()].filter((node) => whyNot(tree, key, node.key) === null);

export function moveNode(tree: Tree, key: string, to: string): Tree {
	const node = tree.get(key);
	if (!node) return tree;
	return new Map(
		[...tree].map(([each, value]) => [each, each === key ? { ...node, parentKey: to } : value])
	);
}

export interface Move {
	key: string;
	to: string;
}

/** What differs between the saved inventory and the one being rearranged */
export function movesBetween(saved: Tree, staged: Tree): Move[] {
	return [...staged.values()]
		.filter((node) => node.parentKey !== saved.get(node.key)?.parentKey)
		.map((node) => ({ key: node.key, to: node.parentKey! }));
}

export function stats(tree: Tree, key: string) {
	const result = { records: 0, valueCents: 0, netCents: 0, late: 0, soon: 0, out: 0 };
	const visit = (node: GraphNode) => {
		if (node.kind === 'equipment') {
			result.records += 1;
			result.valueCents += node.valueCents;
			result.netCents += node.netCents;
			if (node.attention === 'late') result.late += 1;
			else if (node.attention === 'soon') result.soon += 1;
			if (node.state === 'OUT_OF_SERVICE') result.out += 1;
		}
		childrenOf(tree, node.key).forEach(visit);
	};
	const start = tree.get(key);
	if (start) visit(start);
	return result;
}

/** The equipment a node holds, at any depth */
export const contentOf = (tree: Tree, key: string) => stats(tree, key).records;

export function needsAction(tree: Tree, key: string): boolean {
	const node = tree.get(key);
	if (!node) return false;
	if (node.kind === 'equipment' && (node.attention || node.state === 'OUT_OF_SERVICE')) return true;
	return childrenOf(tree, key).some((child) => needsAction(tree, child.key));
}

/**
 * Where each shown node goes: the column, and the row (which may be fractional: a parent sits
 * between its first and its last child).
 */
export function layoutTree(tree: Tree, open: ReadonlySet<string>, onlyAction = false) {
	const positions = new Map<string, { column: number; row: number }>();
	let row = 0;
	const visit = (node: GraphNode) => {
		const kids = open.has(node.key)
			? childrenOf(tree, node.key).filter((kid) => !onlyAction || needsAction(tree, kid.key))
			: [];
		const column = columnOf(tree, node);
		if (!kids.length) {
			positions.set(node.key, { column, row });
			row += 1;
			return;
		}
		kids.forEach(visit);
		positions.set(node.key, {
			column,
			row: (positions.get(kids[0]!.key)!.row + positions.get(kids[kids.length - 1]!.key)!.row) / 2
		});
	};
	const root = tree.get('root');
	if (root) visit(root);
	return { positions, rows: row };
}

/** Moves as sent by the page: `e12>f5`, one per line */
export const moveLine = (move: Move) => `${move.key}>${move.to}`;

const moveKey = /^[fae]\d+$/;
const targetKey = /^(?:[cfa]\d+|sans)$/;

export function readMoves(value: string): Move[] | null {
	const moves: Move[] = [];
	for (const line of value.split('\n').filter(Boolean)) {
		const [key, to, extra] = line.split('>');
		if (!key || !to || extra !== undefined || !moveKey.test(key) || !targetKey.test(to))
			return null;
		moves.push({ key, to });
	}
	return moves;
}
