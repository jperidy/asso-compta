import { describe, expect, it } from 'vitest';
import { funderOf, funding } from '#lib/domain/funders';
import { change, compare, resultWord, waterfall } from '#lib/domain/charts';

describe('waterfall', () => {
	it('places each change where the previous step ended, below zero included', () => {
		const { bars, zero } = waterfall([
			{ label: 'start', cents: 100, total: true },
			{ label: 'down', cents: -150 },
			{ label: 'end', cents: -50, total: true }
		]);
		expect(zero).toBeCloseTo(100 / 3);
		expect(bars.map((b) => [Math.round(b.left), Math.round(b.width)])).toEqual([
			[33, 67],
			[0, 100],
			[0, 33]
		]);
	});

	it('draws nothing for nothing', () => {
		expect(waterfall([{ label: 'empty', cents: 0, total: true }]).bars[0]!.width).toBe(0);
	});
});

describe('sentences', () => {
	it('gives a share only over a positive amount', () => {
		expect(change(114, 100)).toBe(14);
		expect(change(100, -100)).toBeNull();
		expect(compare(11400, 10000, 2025)).toMatch(/^\+14,00\s€ par rapport à 2025, soit \+14 %$/);
		expect(compare(100, -100, 2025)).not.toContain('%');
		expect(compare(100, 100, 2025)).toBe('stable par rapport à 2025');
		expect([1, -1, 0].map(resultWord)).toEqual(['excédent', 'déficit', 'équilibre']);
	});
});

describe('funding', () => {
	const funders = [
		{ id: 1, name: 'Mairie', patterns: 'commune de ville' },
		{ id: 2, name: 'Département', patterns: 'DEPARTEMENT, paierie' }
	];
	const subsidy = (date: string, label: string, amountCents: number, investment = false) => ({
		date,
		label,
		amountCents,
		investment
	});

	it('recognises funders without case nor accents, the first one winning', () => {
		expect(funderOf('VIR Paierie Départementale', funders)?.name).toBe('Département');
		expect(funderOf('COMMUNE DE VILLE paierie', funders)?.name).toBe('Mairie');
		expect(funderOf('VIR INCONNU', funders)).toBeUndefined();
	});

	it('adds up by funder and year, keeping apart what is only expected', () => {
		const result = funding(
			[
				subsidy('2026-01-01', 'commune de ville', 100),
				subsidy('2027-01-01', 'commune de ville', 200, true),
				subsidy('2027-02-01', 'autre', 50)
			],
			funders,
			[2026, 2027],
			{ year: 2027, cents: 400 }
		);
		expect(result.rows.map((r) => [r.name, r.cents])).toEqual([
			['Mairie', [100, 200]],
			['Non identifié', [0, 50]]
		]);
		expect(result.investment).toEqual([0, 200]);
		expect(result.expected).toEqual([0, 150]);
		expect(result.totals).toEqual([100, 400]);
	});
});
