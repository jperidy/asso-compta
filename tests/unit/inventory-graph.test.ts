import { describe, expect, it } from 'vitest';
import {
	buildGraph,
	columnOf,
	equipmentColumn,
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
	assemblyId: null,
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
	assemblies: [
		{ id: 1, name: 'Optimist 01 complet', categoryId: 1, fleetId: 1, parentId: null },
		{ id: 2, name: 'Gréement', categoryId: 1, fleetId: 1, parentId: 1 }
	],
	items: [
		item(1, 'Optimist 01', { assemblyId: 1 }),
		item(2, 'Voile', { assemblyId: 2 }),
		item(3, 'Gouvernail', { assemblyId: 1, attention: 'late' }),
		item(4, 'Kayak 01', { fleetId: 2 }),
		item(5, 'Gilets', { categoryId: 2, fleetId: null }),
		item(6, 'Vieux', { state: 'DISPOSED' }),
		item(7, 'Sans classement', { categoryId: null, fleetId: null })
	]
};
const tree = toTree(buildGraph(source));

describe('buildGraph', () => {
	it('puts each record under its ensemble, its park, its family or the unclassified', () => {
		const parent = (key: string) => tree.get(key)?.parentKey;
		expect(parent('c1')).toBe('root');
		expect(parent('f1')).toBe('c1');
		expect(parent('a1')).toBe('f1');
		expect(parent('a2')).toBe('a1');
		expect(parent('e1')).toBe('a1');
		expect(parent('e2')).toBe('a2');
		expect(parent('e4')).toBe('f2');
		expect(parent('e5')).toBe('c2');
		expect(parent('e7')).toBe('sans');
	});

	it('leaves out what left the park, and shows « Non classé » only when needed', () => {
		expect(tree.has('e6')).toBe(false);
		const without = toTree(buildGraph({ ...source, items: source.items.slice(0, 5) }));
		expect(without.has('sans')).toBe(false);
	});

	it('keeps the equipment of an ensemble visible as equipment, beside the ensemble', () => {
		expect(tree.get('e1')?.kind).toBe('equipment');
		expect(tree.get('a1')?.kind).toBe('assembly');
		expect(childrenOf(tree, 'a1').map((node) => node.key)).toEqual(['a2', 'e3', 'e1']);
	});

	it('puts ensembles one column per level, and the equipment always in the last', () => {
		expect(columnOf(tree, tree.get('a1')!)).toBe(3);
		expect(columnOf(tree, tree.get('a2')!)).toBe(4);
		for (const key of ['e1', 'e2', 'e4']) {
			expect(columnOf(tree, tree.get(key)!)).toBe(equipmentColumn);
		}
	});

	it('keeps an empty ensemble and shows « Non classé » for an unfiled one', () => {
		const lone = toTree(
			buildGraph({
				...source,
				assemblies: [{ id: 9, name: 'Vide', categoryId: null, fleetId: null, parentId: null }],
				items: []
			})
		);
		expect(lone.get('a9')?.parentKey).toBe('sans');
		expect(lone.has('sans')).toBe(true);
	});
});

describe('inPark', () => {
	const all = buildGraph(source, { keepLeft: true });

	it('keeps what left the park only when asked, then takes it away again', () => {
		expect(all.some((node) => node.key === 'e6')).toBe(true);
		expect(inPark(all).map((node) => node.key)).toEqual(buildGraph(source).map((node) => node.key));
	});

	it('drops an ensemble whose equipment all left, and keeps the others where they are', () => {
		const leaving = buildGraph(
			{
				...source,
				items: [
					item(1, 'Optimist 01', { assemblyId: 1, state: 'DISPOSED' }),
					item(2, 'Voile', { assemblyId: 2, state: 'DISPOSED' }),
					item(3, 'Gouvernail', { assemblyId: 1 }),
					item(7, 'Sans classement', { categoryId: null, fleetId: null, state: 'DISPOSED' })
				]
			},
			{ keepLeft: true }
		);
		const shown = toTree(inPark(leaving));
		expect(shown.has('e1')).toBe(false);
		expect(shown.has('a2')).toBe(false);
		expect(shown.get('e3')?.parentKey).toBe('a1');
		expect(shown.has('sans')).toBe(false);
	});

	it('changes nothing when nothing left', () => {
		const here = buildGraph({ ...source, items: source.items.slice(0, 5) });
		expect(inPark(here)).toBe(here);
	});
});

describe('stats and attention', () => {
	it('adds up every record of a branch, at any depth', () => {
		expect(stats(tree, 'f1')).toMatchObject({ records: 3, valueCents: 30_000, late: 1 });
		expect(stats(tree, 'a1')).toMatchObject({ records: 3, netCents: 12_000 });
		expect(stats(tree, 'a2').records).toBe(1);
		expect(stats(tree, 'root').records).toBe(6);
	});

	it('counts only equipment: an ensemble holds none of its own', () => {
		expect(contentOf(tree, 'a1')).toBe(3);
		expect(contentOf(tree, 'f1')).toBe(3);
		expect(stats(tree, 'e1').records).toBe(1);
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

	it('lets an equipment go to a park, a family, the unclassified or an ensemble', () => {
		expect(whyNot(tree, 'e4', 'f1')).toBeNull();
		expect(whyNot(tree, 'e4', 'c2')).toBeNull();
		expect(whyNot(tree, 'e4', 'sans')).toBeNull();
		expect(whyNot(tree, 'e4', 'a2')).toBeNull();
		expect(whyNot(tree, 'e2', 'f2')).toBeNull();
	});

	it('lets an ensemble go where an equipment goes, with what it holds', () => {
		expect(whyNot(tree, 'a2', 'f2')).toBeNull();
		expect(whyNot(tree, 'a2', 'c2')).toBeNull();
		expect(whyNot(tree, 'a1', 'f2')).toBeNull();
	});

	it('refuses what the inventory cannot hold', () => {
		expect(whyNot(tree, 'e4', 'e1')).toMatch('pas possible');
		expect(whyNot(tree, 'a2', 'a1')).toMatch('déjà là');
		expect(whyNot(tree, 'a1', 'a1')).toMatch('lui-même');
		expect(whyNot(tree, 'a1', 'a2')).toMatch('lui-même');
		expect(whyNot(tree, 'c1', 'c2')).toMatch('ne se déplace pas');
		expect(whyNot(tree, 'e4', 'root')).toMatch('pas possible');
	});

	it('keeps ensembles within three levels', () => {
		const deep = toTree(
			buildGraph({
				...source,
				assemblies: [
					...source.assemblies,
					{ id: 3, name: 'Sous-gréement', categoryId: 1, fleetId: 1, parentId: 2 },
					{ id: 4, name: 'Autre', categoryId: 1, fleetId: 2, parentId: null }
				],
				items: [item(1, 'Optimist 01', { assemblyId: 1 })]
			})
		);
		expect(whyNot(deep, 'e1', 'a3')).toBeNull();
		expect(whyNot(deep, 'a4', 'a3')).toMatch('3 niveaux');
		expect(whyNot(deep, 'a1', 'a4')).toMatch('3 niveaux');
		expect(whyNot(deep, 'a4', 'a1')).toBeNull();
	});

	it('follows the arrangement in progress', () => {
		const staged = moveNode(tree, 'a2', 'f2');
		expect(whyNot(staged, 'a1', 'a2')).toBeNull();
		expect(columnOf(staged, staged.get('a2')!)).toBe(3);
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
		expect(readMoves('e4>f1\nf2>c2\na1>a2')).toEqual([
			{ key: 'e4', to: 'f1' },
			{ key: 'f2', to: 'c2' },
			{ key: 'a1', to: 'a2' }
		]);
		expect(readMoves('')).toEqual([]);
		expect(readMoves('c1>c2')).toBeNull();
		expect(readMoves('e4>nowhere')).toBeNull();
		expect(readMoves('e4>f1>f2')).toBeNull();
		expect(readMoves('e4>e1')).toBeNull();
	});
});

describe('layoutTree', () => {
	it('shows what is open, centres a parent on its children and stacks the leaves', () => {
		const closed = layoutTree(tree, new Set(['root', 'c1', 'f1']));
		expect([...closed.positions.keys()]).toContain('a1');
		expect(closed.positions.has('e1')).toBe(false);
		const opened = layoutTree(tree, new Set(['root', 'c1', 'f1', 'a1']));
		expect(opened.positions.has('e1')).toBe(true);
		expect(opened.positions.get('a1')!.row).toBe(
			(opened.positions.get('a2')!.row + opened.positions.get('e1')!.row) / 2
		);
		expect(opened.rows).toBeGreaterThan(closed.rows);
	});

	it('keeps only the branches which ask for something on request', () => {
		const { positions } = layoutTree(tree, new Set(['root', 'c1', 'f1', 'f2', 'a1']), true);
		expect(positions.has('e3')).toBe(true);
		expect(positions.has('f2')).toBe(false);
	});
});
