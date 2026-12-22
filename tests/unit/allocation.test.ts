import { describe, expect, it } from 'vitest';
import {
	allocationProblem,
	costDate,
	costRows,
	lineHref,
	noFigures,
	spread,
	spreadProblem
} from '#lib/domain/allocation';

describe('allocation rules', () => {
	it('accepts what is left, no more, in the same sense', () => {
		expect(allocationProblem(5000, 10_000)).toBeNull();
		expect(allocationProblem(10_000, 10_000)).toBeNull();
		expect(allocationProblem(10_001, 10_000)).toContain('dépasse');
		expect(allocationProblem(-500, 10_000)).toContain('même sens');
		expect(allocationProblem(0, 10_000)).toContain('montant');
		expect(allocationProblem(100, 0)).toContain('entièrement');
		expect(allocationProblem(-500, -1000)).toBeNull();
	});

	it('spreads equally, the first records taking the remaining cents', () => {
		const members = [1, 2, 3].map((id) => ({ id, valueCents: 0 }));
		expect([...spread(1000, members, 'equal').values()]).toEqual([334, 333, 333]);
	});

	it('spreads by value, and equally when nothing has a value', () => {
		const members = [
			{ id: 1, valueCents: 3000 },
			{ id: 2, valueCents: 1000 }
		];
		expect([...spread(1000, members, 'value').values()]).toEqual([750, 250]);
		const none = members.map((m) => ({ ...m, valueCents: 0 }));
		expect([...spread(1001, none, 'value').values()]).toEqual([501, 500]);
	});

	it('spreads a credit the same way, with the same sign', () => {
		const members = [1, 2].map((id) => ({ id, valueCents: 0 }));
		expect([...spread(-101, members, 'equal').values()]).toEqual([-51, -50]);
	});

	it('checks a typed spread against the total', () => {
		expect(
			spreadProblem(
				100,
				new Map([
					[1, 60],
					[2, 40]
				])
			)
		).toBeNull();
		expect(
			spreadProblem(
				100,
				new Map([
					[1, 60],
					[2, 50]
				])
			)
		).toContain('dépassent');
		expect(spreadProblem(100, new Map([[1, 10]]))).toContain('n’atteignent pas');
	});

	it('dates a cost from the start of its service, else its invoice', () => {
		expect(costDate('2026-03-01', ['', '2026-06-01', '2026-05-01'])).toBe('2026-05-01');
		expect(costDate('2026-03-01', ['', ''])).toBe('2026-03-01');
	});

	it('adds each node up, leaving out empty branches', () => {
		const rows = costRows([
			{
				key: 'c1',
				label: 'Famille',
				href: '/c1',
				own: noFigures,
				children: [
					{
						key: 'e1',
						label: 'A',
						href: '/e1',
						own: { ...noFigures, costCents: 300, purchaseCents: 1000 },
						children: []
					},
					{
						key: 'e2',
						label: 'B',
						href: '/e2',
						own: { ...noFigures, costCents: 200, purchaseCents: 500 },
						children: []
					},
					{ key: 'e3', label: 'Vide', href: '/e3', own: noFigures, children: [] }
				]
			},
			{ key: 'c2', label: 'Rien', href: '/c2', own: noFigures, children: [] }
		]);
		expect(rows.map((r) => [r.label, r.depth, r.costCents, r.purchaseCents])).toEqual([
			['Famille', 0, 500, 1500],
			['A', 1, 300, 1000],
			['B', 1, 200, 500]
		]);
	});
});

describe('lineHref', () => {
	it('sends an asset line to the value form and a charge line to the allocation form', () => {
		expect(lineHref(5, { position: 2, kind: 'asset', categoryId: 9 })).toBe(
			'/inventaire/valeurs/nouvelle?depense=5&ligne=2'
		);
		expect(lineHref(5, { position: 3, kind: 'charge', categoryId: 9 })).toBe(
			'/inventaire/affectations/nouvelle?depense=5&categorie=9&ligne=3'
		);
	});
});
