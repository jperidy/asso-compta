import { describe, expect, it } from 'vitest';
import {
	criterionProblem,
	currentYear,
	describeCriteria,
	distinctTypes,
	emptyCriterion,
	matchesCriteria,
	onlyUsers,
	parseCriteria,
	readableType,
	readCriterion,
	yearLabel,
	yearOptions,
	type Criterion,
	type PersonFacts
} from '#lib/domain/mail-audience';
import { defaultRule, defaultRules } from '#lib/domain/members';

const person = (extra: Partial<PersonFacts> = {}): PersonFacts => ({
	structure: false,
	benefactor: false,
	titles: [],
	orders: [],
	groupIds: [],
	user: '',
	...extra
});
const card = (year: number, name = 'Carte annuelle') => ({
	year,
	nature: 'MEMBERSHIP' as const,
	category: null,
	name: `${name} ${year}`
});
const licence = (year: number, name = 'Passeport voile') => ({
	year,
	nature: 'LICENCE' as const,
	category: null,
	name
});
const order = (year: number, productType: string, productName = 'Kayak') => ({
	year,
	productType,
	productName
});
type OfKind<K, C = Criterion> = C extends { kind: infer X } ? (K extends X ? C : never) : never;
/** A criterion with only the fields that matter to the test */
const rule = <K extends Criterion['kind']>(kind: K, extra: Partial<OfKind<K>> = {}) =>
	({ ...emptyCriterion(kind), ...extra }) as Criterion;
const match = (p: PersonFacts, criteria: Criterion[], date = '2026-09-01') =>
	matchesCriteria(p, criteria, { date, rules: defaultRules });

describe('memberships and licences', () => {
	it('finds a type whatever the year in its name, accents and case', () => {
		const c = [rule('membership', { types: ['carte ANNUELLE'] })];
		expect(match(person({ titles: [card(2026)] }), c)).toBe(true);
		expect(match(person({ titles: [card(2026, 'Carte estivale')] }), c)).toBe(false);
		expect(match(person(), c)).toBe(false);
	});
	it('finds the clients who only rent', () => {
		const c = [
			rule('purchase', { types: ['location'], years: ['2026'] }),
			rule('membership', { has: false, years: ['2026'] })
		];
		expect(match(person({ orders: [order(2026, 'location')] }), c)).toBe(true);
		expect(match(person({ orders: [order(2026, 'location')], titles: [card(2026)] }), c)).toBe(
			false
		);
		expect(match(person({ orders: [order(2026, 'stage')] }), c)).toBe(false);
	});
	it('finds those to remind in January, and forgets them once they renew', () => {
		const c = [
			rule('membership', { years: ['previous'] }),
			rule('membership', { has: false, years: ['current'] })
		];
		const january = '2027-01-05';
		expect(match(person({ titles: [card(2026)] }), c, january)).toBe(true);
		expect(match(person({ titles: [card(2026), card(2027)] }), c, january)).toBe(false);
		expect(match(person({ titles: [card(2025)] }), c, january)).toBe(false);
	});
	it('judges the state on every year, not on last year alone', () => {
		const c = [rule('membership', { years: ['previous'], states: ['EXPIRED'] })];
		expect(match(person({ titles: [card(2025)] }), c)).toBe(true);
		expect(match(person({ titles: [card(2025), card(2026)] }), c)).toBe(false);
		const missing = [rule('licence', { has: false, states: ['CURRENT'] })];
		expect(match(person({ titles: [licence(2025)] }), missing)).toBe(true);
		expect(match(person(), missing)).toBe(true);
		expect(match(person({ titles: [licence(2026)] }), missing)).toBe(false);
	});
	it('accepts any of the values of a criterion', () => {
		const c = [rule('membership', { years: ['current', 'previous'] })];
		expect(match(person({ titles: [card(2025)] }), c)).toBe(true);
		expect(match(person({ titles: [card(2026)] }), c)).toBe(true);
		expect(match(person({ titles: [card(2024)] }), c)).toBe(false);
	});
});

describe('the other criteria', () => {
	it('selects by product, person, group and account', () => {
		const p = person({
			orders: [order(2026, 'stage', 'Stage Été optimist')],
			groupIds: [3],
			benefactor: true,
			user: 'user'
		});
		expect(match(p, [rule('purchase', { product: 'ete' })])).toBe(true);
		expect(match(p, [rule('purchase', { product: 'kayak' })])).toBe(false);
		expect(match(p, [rule('person', { traits: ['BENEFACTOR'] })])).toBe(true);
		expect(match(p, [rule('person', { has: false, traits: ['STRUCTURE'] })])).toBe(true);
		expect(match(p, [rule('group', { groups: [3, 4] })])).toBe(true);
		expect(match(p, [rule('group', { has: false, groups: [3] })])).toBe(false);
		expect(match(p, [rule('user')])).toBe(true);
		expect(match(p, [rule('user', { users: 'admin' })])).toBe(false);
	});
	it('takes users from the accounts only when nothing else is asked', () => {
		expect(onlyUsers([rule('user')])).toBe(true);
		expect(onlyUsers([rule('user', { has: false })])).toBe(false);
		expect(onlyUsers([rule('user'), rule('group', { groups: [1] })])).toBe(false);
		expect(onlyUsers([])).toBe(false);
	});
	it('is everyone without criteria', () => expect(match(person(), [])).toBe(true));
	it('says what is missing', () => {
		expect(criterionProblem(rule('person'))).toMatch(/Personne/);
		expect(criterionProblem(rule('group'))).toMatch(/Groupe/);
		expect(criterionProblem(rule('membership'))).toBeNull();
	});
});

describe('years', () => {
	it('shows the real years behind the relative ones', () => {
		expect(yearLabel('previous', 2026)).toBe('année précédente (2025)');
		expect(yearLabel('previous3', 2027)).toBe('3 années précédentes (2024 à 2026)');
		expect(yearOptions([2026], 2026).map(([value]) => value)).toEqual([
			'current',
			'previous',
			'previous2',
			'previous3',
			'2026'
		]);
	});
	it('follows a season that straddles two years', () => {
		const season = { ...defaultRule, startMonth: 9, endMonth: 8, endNextYear: true };
		expect(currentYear('2027-01-05', season)).toBe(2026);
		expect(currentYear('2027-09-05', season)).toBe(2027);
		expect(currentYear('2027-01-05', defaultRule)).toBe(2027);
	});
});

describe('types', () => {
	it('merges the years of one type', () => {
		expect(
			distinctTypes([
				'Passeport voile',
				'passeport voile 2027',
				'Carte 2026 - été',
				'Licence - 18 ans',
				''
			])
		).toEqual(['Carte - été', 'Licence - 18 ans', 'Passeport voile']);
		expect(distinctTypes(['2026'])).toEqual(['2026']);
	});
	it('makes codes readable', () => expect(readableType('bon_cadeau')).toBe('Bon cadeau'));
});

describe('criteria as text', () => {
	it('reads back what it wrote', () => {
		const criteria = [
			rule('membership', { types: ['Carte'], years: ['previous', '2024'], states: ['EXPIRED'] }),
			rule('purchase', { has: false, product: 'kayak' }),
			rule('person', { traits: ['STRUCTURE'] }),
			rule('group', { groups: [2] }),
			rule('user', { users: 'admin' })
		];
		expect(parseCriteria(JSON.stringify(criteria))).toEqual(criteria);
		expect(parseCriteria('[]')).toEqual([]);
	});
	it('refuses what it does not know rather than widening the audience', () => {
		for (const text of [
			'nope',
			'null',
			'[1]',
			'[{"kind":"wrong","has":true}]',
			'[{"kind":"membership","has":true,"years":["someday"]}]',
			'[{"kind":"licence","has":true,"states":["LOST"]}]',
			'[{"kind":"person","has":true,"traits":["TALL"]}]',
			'[{"kind":"person","has":true,"traits":[]}]',
			'[{"kind":"group","has":true,"groups":["x"]}]',
			'[{"kind":"user","has":true}]'
		])
			expect(parseCriteria(text), text).toBeNull();
		expect(readCriterion({ kind: 'membership' })).toBeNull();
	});
	it('describes itself', () => {
		const current = { membership: 2026, licence: 2026, purchase: 2026 };
		expect(
			describeCriteria(
				[
					rule('membership', { types: ['Carte'], years: ['previous'], states: ['EXPIRED'] }),
					rule('purchase', { has: false }),
					rule('purchase', { types: ['bon_cadeau'], product: 'kayak' }),
					rule('person', { traits: ['STRUCTURE'] }),
					rule('group', { groups: [1, 9] }),
					rule('user')
				],
				current,
				{ 1: 'Bureau' }
			)
		).toBe(
			'a une cotisation « Carte » expirée — année précédente (2025) · n’a pas acheté de produit · a acheté « Bon cadeau » un produit « kayak » · est structure · est dans « Bureau ou groupe supprimé » · est utilisateur de l’application'
		);
		expect(describeCriteria([], current)).toBe('Tout le monde');
		expect(describeCriteria(null, current)).toMatch(/à refaire/);
	});
});

describe('audiences saved up to 0.1.41', () => {
	const types = { ANNUAL: ['Carte annuelle'], SEASONAL: ['Carte estivale'] };
	const former = (extra: object) =>
		parseCriteria(
			JSON.stringify({
				years: [],
				categories: [],
				membership: [],
				licence: [],
				membershipTaken: null,
				licenceTaken: null,
				groups: [],
				users: '',
				bought: '',
				...extra
			}),
			types
		);
	it('translates what criteria can say', () => {
		expect(former({ years: [2025], categories: ['ANNUAL'] })).toEqual([
			rule('membership', { types: ['Carte annuelle'], years: ['2025'] })
		]);
		expect(former({ categories: ['NON_MEMBER'] })).toEqual([
			rule('purchase', { years: ['current'] }),
			rule('membership', { has: false, years: ['current'] })
		]);
		expect(former({ categories: ['BENEFACTOR'], groups: [4] })).toEqual([
			rule('person', { traits: ['BENEFACTOR'] }),
			rule('group', { groups: [4] })
		]);
		expect(
			former({ licence: ['EXPIRED', 'NONE'], membershipTaken: { year: 2026, taken: false } })
		).toEqual([
			rule('membership', { has: false, years: ['2026'] }),
			rule('licence', { has: false, states: ['CURRENT', 'UPCOMING'] })
		]);
		expect(former({ membership: ['NONE'] })).toEqual([rule('membership', { has: false })]);
		expect(former({ years: [2026], bought: 'camp' })).toEqual([
			rule('purchase', { product: 'camp', years: ['2026'] })
		]);
		expect(former({ users: 'admin' })).toEqual([rule('user', { users: 'admin' })]);
		expect(former({})).toEqual([]);
	});
	it('gives up on what they cannot say, instead of writing to the wrong people', () => {
		expect(former({ years: [2025] })).toBeNull();
		expect(former({ categories: ['ANNUAL', 'BENEFACTOR'] })).toBeNull();
		expect(former({ users: 'all', groups: [1] })).toBeNull();
		expect(parseCriteria('{"categories":["ANNUAL"]}')).toBeNull();
	});
});
