import { describe, expect, it } from 'vitest';
import {
	describeCriteria,
	emptyCriteria,
	isEmptyCriteria,
	matchesCriteria,
	parseCriteria,
	predefinedAudiences,
	type PersonFacts
} from '#lib/domain/mail-audience';
import { defaultRules } from '#lib/domain/members';

const context = { date: '2026-09-01', rules: defaultRules };
const person = (extra: Partial<PersonFacts> = {}): PersonFacts => ({
	structure: false,
	benefactor: false,
	titles: [],
	orders: [],
	groupIds: [],
	...extra
});
const annual = (year: number) => ({
	year,
	nature: 'MEMBERSHIP' as const,
	category: 'ANNUAL' as const
});
const seasonal = (year: number) => ({
	year,
	nature: 'MEMBERSHIP' as const,
	category: 'SEASONAL' as const
});
const licence = (year: number) => ({ year, nature: 'LICENCE' as const, category: null });
const match = (p: PersonFacts, c: Partial<typeof emptyCriteria>) =>
	matchesCriteria(p, { ...emptyCriteria, ...c }, context);

describe('audiences', () => {
	it('selects by year and category', () => {
		const p = person({ titles: [annual(2025)] });
		expect(match(p, { years: [2025], categories: ['ANNUAL'] })).toBe(true);
		expect(match(p, { years: [2026], categories: ['ANNUAL'] })).toBe(false);
		expect(match(p, { years: [2025] })).toBe(true);
		expect(match(p, { years: [2024] })).toBe(false);
	});
	it('takes the year of today when none is given', () => {
		expect(match(person({ titles: [annual(2026)] }), { categories: ['ANNUAL'] })).toBe(true);
		expect(match(person({ titles: [annual(2025)] }), { categories: ['ANNUAL'] })).toBe(false);
	});
	it('finds the annual members whose licence has expired', () => {
		const c = { categories: ['ANNUAL' as const], licence: ['EXPIRED' as const] };
		expect(match(person({ titles: [annual(2026), licence(2025)] }), c)).toBe(true);
		expect(match(person({ titles: [annual(2026), licence(2026)] }), c)).toBe(false);
	});
	it('finds seasonal members of 2025 who took no card in 2026', () => {
		const c = {
			years: [2025],
			categories: ['SEASONAL' as const],
			membershipTaken: { year: 2026, taken: false }
		};
		expect(match(person({ titles: [seasonal(2025)] }), c)).toBe(true);
		expect(match(person({ titles: [seasonal(2025), seasonal(2026)] }), c)).toBe(false);
	});
	it('lists non-members of a year', () => {
		const c = { years: [2026], categories: ['NON_MEMBER' as const] };
		expect(match(person({ orders: [{ year: 2026, productName: 'Location' }] }), c)).toBe(true);
		expect(
			match(
				person({ orders: [{ year: 2026, productName: 'Location' }], titles: [annual(2026)] }),
				c
			)
		).toBe(false);
	});
	it('selects by a product bought, groups, and benefactor mark', () => {
		const p = person({
			orders: [{ year: 2026, productName: 'Stage Été optimist' }],
			groupIds: [3],
			benefactor: true
		});
		expect(match(p, { bought: 'ete' })).toBe(true);
		expect(match(p, { bought: 'kayak' })).toBe(false);
		expect(match(p, { groups: [3] })).toBe(true);
		expect(match(p, { groups: [4] })).toBe(false);
		expect(match(p, { categories: ['BENEFACTOR'] })).toBe(true);
	});
});

describe('criteria as text', () => {
	it('survives garbage and old content', () => {
		expect(parseCriteria('nope')).toEqual(emptyCriteria);
		expect(
			parseCriteria('{"years":["2025","x"],"categories":["ANNUAL","WRONG"],"users":"admin"}')
		).toMatchObject({
			years: [2025],
			categories: ['ANNUAL'],
			users: 'admin'
		});
		expect(isEmptyCriteria(emptyCriteria)).toBe(true);
	});
	it('describes itself', () => {
		expect(describeCriteria({ ...emptyCriteria, years: [2025], licence: ['EXPIRED'] })).toBe(
			'année 2025 · licence expirée'
		);
		expect(describeCriteria(emptyCriteria)).toBe('Tout le monde');
	});
	it('has an audience per year for the predefined ones', () => {
		const names = predefinedAudiences([2025, 2024]).map((a) => a.name);
		expect(names).toContain('Non adhérents 2024');
		expect(names).toContain('Adhérents navigants saisonniers 2025');
		expect(names).toContain('Administrateurs de l’application');
	});
});
