import { describe, expect, it } from 'vitest';
import {
	buildGraph,
	columnOf,
	inPark,
	layoutTree,
	movesBetween,
	moveNode,
	needsAction,
	readMoves,
	childrenOf,
	contentOf,
	stats,
	targetsFor,
	toTree,
	whyNot,
	type GraphSource
} from '#lib/domain/inventory-graph';

const item = (
	id: number,
	name: string,
	place: Partial<GraphSource['items'][number]> = {}
): GraphSource['items'][number] => ({
	id,
	name,
	categoryId: 1,
	fleetId: 1,
	parentId: null,
	state: 'IN_SERVICE',
	attention: null,
	dueDate: '',
	valueCents: 10_000,
	netCents: 4_000,
	...place
});

const source: GraphSource = {
	rootName: 'Mon établissement',
	categories: [
		{
			id: 1,
			name: 'Bateaux',
			fleets: [
				{ id: 1, name: 'Optimist' },
				{ id: 2, name: 'Kayaks' }
			]
		},
		{ id: 2, name: 'Sécurité', fleets: [] }
	],
	items: [
		item(1, 'Optimist 01'),
		item(2, 'Voile', { parentId: 1 }),
		item(3, 'Gouvernail', { parentId: 1, attention: 'late' }),
		item(4, 'Kayak 01', { fleetId: 2 }),
		item(5, 'Gilets', { categoryId: 2, fleetId: null }),
		item(6, 'Vieux', { state: 'DISPOSED' }),
		item(7, 'Sans classement', { categoryId: null, fleetId: null })
	]
};
const tree = toTree(buildGraph(source));

describe('buildGraph', () => {
	it('puts each record under its parent, its park, its family or the unclassified', () => {
		const parent = (key: string) => tree.get(key)?.parentKey;
		expect(parent('c1')).toBe('root');
		expect(parent('f1')).toBe('c1');
		expect(parent('e1')).toBe('f1');
		expect(parent('e2')).toBe('e1');
		expect(parent('e5')).toBe('c2');
		expect(parent('e7')).toBe('sans');
	});

	it('leaves out what left the park, and shows « Non classé » only when needed', () => {
		expect(tree.has('e6')).toBe(false);
		const without = toTree(buildGraph({ ...source, items: source.items.slice(0, 5) }));
		expect(without.has('sans')).toBe(false);
	});

	it('puts a record with parts in the column of the sets, and the others with the equipment', () => {
		expect(columnOf(tree, tree.get('e1')!)).toBe(3);
		expect(columnOf(tree, tree.get('e2')!)).toBe(4);
		expect(columnOf(tree, tree.get('e4')!)).toBe(4);
	});
});

describe('inPark', () => {
	const all = buildGraph(source, { keepLeft: true });

	it('keeps what left the park only when asked, then takes it away again', () => {
		expect(all.some((node) => node.key === 'e6')).toBe(true);
		expect(inPark(all).map((node) => node.key)).toEqual(buildGraph(source).map((node) => node.key));
	});

	it('hands the parts of a set which left to what the set was under', () => {
		const leaving = buildGraph(
			{
				...source,
				items: [
					item(1, 'Optimist 01', { state: 'DISPOSED' }),
					item(2, 'Voile', { parentId: 1 }),
					item(7, 'Sans classement', { categoryId: null, fleetId: null, state: 'DISPOSED' })
				]
			},
			{ keepLeft: true }
		);
		const shown = toTree(inPark(leaving));
		expect(shown.has('e1')).toBe(false);
		expect(shown.get('e2')?.parentKey).toBe('f1');
		expect(shown.has('sans')).toBe(false);
	});

	it('changes nothing when nothing left', () => {
		const here = buildGraph({ ...source, items: source.items.slice(0, 5) });
		expect(inPark(here)).toBe(here);
	});
});

describe('stats and attention', () => {
	it('counts every record of a branch, the set included', () => {
		expect(stats(tree, 'f1')).toMatchObject({ records: 3, valueCents: 30_000, late: 1 });
		expect(stats(tree, 'root').records).toBe(6);
	});

	it('does not count an ensemble among what it holds', () => {
		const ensemble = [...tree.values()].find(
			(node) =>
				childrenOf(tree, node.key).some((c) => c.kind === 'equipment') && node.kind === 'equipment'
		)!;
		expect(contentOf(tree, ensemble.key)).toBe(stats(tree, ensemble.key).records - 1);
		expect(contentOf(tree, 'f1')).toBe(3);
	});

	it('tells which branches ask for something', () => {
		expect(needsAction(tree, 'c1')).toBe(true);
		expect(needsAction(tree, 'f2')).toBe(false);
	});
});

describe('whyNot', () => {
	it('lets a fleet go to another family only', () => {
		expect(whyNot(tree, 'f2', 'c2')).toBeNull();
		expect(whyNot(tree, 'f2', 'f1')).toMatch('famille');
		expect(whyNot(tree, 'f2', 'c1')).toMatch('déjà');
	});

	it('lets an equipment go to a park, a family, the unclassified or another record', () => {
		expect(whyNot(tree, 'e4', 'f1')).toBeNull();
		expect(whyNot(tree, 'e4', 'c2')).toBeNull();
		expect(whyNot(tree, 'e4', 'sans')).toBeNull();
		expect(whyNot(tree, 'e4', 'e1')).toBeNull();
		expect(whyNot(tree, 'e2', 'f2')).toBeNull();
	});

	it('refuses what the inventory cannot hold', () => {
		expect(whyNot(tree, 'e4', 'e4')).toMatch('lui-même');
		expect(whyNot(tree, 'e4', 'e2')).toMatch('fait déjà partie');
		expect(whyNot(tree, 'e1', 'e4')).toMatch('a des éléments');
		expect(whyNot(tree, 'c1', 'c2')).toMatch('ne se déplace pas');
		expect(whyNot(tree, 'e4', 'root')).toMatch('pas possible');
	});

	it('follows the arrangement in progress', () => {
		const staged = moveNode(tree, 'e4', 'e1');
		expect(whyNot(staged, 'e5', 'e4')).toMatch('fait déjà partie');
		expect(columnOf(staged, staged.get('e1')!)).toBe(3);
		expect(targetsFor(tree, 'f2').map((node) => node.key)).toEqual(['c2']);
	});
});

describe('moves', () => {
	it('lists what differs from the saved inventory, and nothing once put back', () => {
		const staged = moveNode(tree, 'e4', 'f1');
		expect(movesBetween(tree, staged)).toEqual([{ key: 'e4', to: 'f1' }]);
		expect(movesBetween(tree, moveNode(staged, 'e4', 'f2'))).toEqual([]);
	});

	it('reads the moves of a form, and refuses anything else', () => {
		expect(readMoves('e4>f1\nf2>c2')).toEqual([
			{ key: 'e4', to: 'f1' },
			{ key: 'f2', to: 'c2' }
		]);
		expect(readMoves('')).toEqual([]);
		expect(readMoves('c1>c2')).toBeNull();
		expect(readMoves('e4>nowhere')).toBeNull();
		expect(readMoves('e4>f1>f2')).toBeNull();
	});
});

describe('layoutTree', () => {
	it('shows what is open, centres a parent on its children and stacks the leaves', () => {
		const closed = layoutTree(tree, new Set(['root', 'c1', 'f1']));
		expect([...closed.positions.keys()]).toContain('e1');
		expect(closed.positions.has('e2')).toBe(false);
		const opened = layoutTree(tree, new Set(['root', 'c1', 'f1', 'e1']));
		expect(opened.positions.has('e2')).toBe(true);
		expect(opened.positions.get('e1')!.row).toBe(
			(opened.positions.get('e2')!.row + opened.positions.get('e3')!.row) / 2
		);
		expect(opened.rows).toBeGreaterThan(closed.rows);
	});

	it('keeps only the branches which ask for something on request', () => {
		const { positions } = layoutTree(tree, new Set(['root', 'c1', 'f1', 'f2', 'e1']), true);
		expect(positions.has('e3')).toBe(true);
		expect(positions.has('f2')).toBe(false);
	});
});
