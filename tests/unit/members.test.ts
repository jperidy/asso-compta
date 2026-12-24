import { describe, expect, it } from 'vitest';
import {
	ageOn,
	categoriesIn,
	checkRule,
	classify,
	defaultRule,
	describeRule,
	isoBirthDate,
	ouiresaClassRules,
	period,
	personKey,
	standing,
	standings,
	type ValidityRule
} from '#lib/domain/members';

const season: ValidityRule = {
	startMonth: 9,
	startDay: 1,
	endMonth: 8,
	endDay: 31,
	endNextYear: true,
	graceDays: 0
};

describe('validity period', () => {
	it('runs from 1 January to 31 December of the year by default', () => {
		expect(period(2026, defaultRule)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
	});
	it('follows a season from September to August', () => {
		expect(period(2026, season)).toEqual({ from: '2026-09-01', to: '2027-08-31' });
	});
	it('falls back to the end of February when the day does not exist', () => {
		expect(period(2027, { ...defaultRule, endMonth: 2, endDay: 29, endNextYear: true })).toEqual({
			from: '2027-01-01',
			to: '2028-02-29'
		});
		expect(period(2026, { ...defaultRule, endMonth: 2, endDay: 29, endNextYear: true }).to).toBe(
			'2027-02-28'
		);
	});
	it('describes itself in a sentence', () => {
		expect(describeRule(2026, defaultRule)).toBe(
			'Un titre de l’année 2026 est valable du 01/01/2026 au 31/12/2026.'
		);
		expect(describeRule(2026, { ...defaultRule, graceDays: 15 })).toContain('plus 15 jours');
	});
	it('refuses impossible settings', () => {
		expect(checkRule(defaultRule)).toBeNull();
		expect(checkRule({ ...defaultRule, endMonth: 13 })).toMatch(/valides/);
		expect(checkRule({ ...defaultRule, graceDays: -1 })).toMatch(/délai/);
		expect(checkRule({ ...season, endNextYear: false })).toMatch(/finir après/);
	});
});

describe('standing on a day', () => {
	it('is current on 31 December and expired on 1 January', () => {
		expect(standing([2026], '2026-12-31', defaultRule)).toEqual({
			state: 'CURRENT',
			from: '2026-01-01',
			until: '2026-12-31'
		});
		expect(standing([2026], '2027-01-01', defaultRule)).toEqual({
			state: 'EXPIRED',
			from: '2026-01-01',
			until: '2026-12-31'
		});
	});
	it('is upcoming for a title of next year sold in December', () => {
		expect(standing([2027], '2026-12-10', defaultRule)).toEqual({
			state: 'UPCOMING',
			from: '2027-01-01',
			until: '2027-12-31'
		});
	});
	it('is current again when this year is bought after last year expired', () => {
		expect(standing([2025, 2026], '2026-03-01', defaultRule).state).toBe('CURRENT');
	});
	it('has none without titles', () => {
		expect(standing([], '2026-03-01', defaultRule)).toEqual({ state: 'NONE' });
	});
	it('counts the grace days after the end', () => {
		const rule = { ...defaultRule, graceDays: 10 };
		expect(standing([2026], '2027-01-10', rule).state).toBe('CURRENT');
		expect(standing([2026], '2027-01-11', rule).state).toBe('EXPIRED');
	});
	it('reads a season across the new year', () => {
		expect(standing([2026], '2027-02-01', season).state).toBe('CURRENT');
		expect(standing([2026], '2027-09-01', season).state).toBe('EXPIRED');
	});
	it('keeps memberships and licences apart', () => {
		const result = standings(
			[
				{ year: 2026, nature: 'MEMBERSHIP', category: 'ANNUAL' },
				{ year: 2025, nature: 'LICENCE', category: null }
			],
			'2026-06-01',
			{ membership: defaultRule, licence: defaultRule }
		);
		expect(result.membership.state).toBe('CURRENT');
		expect(result.licence.state).toBe('EXPIRED');
	});
});

describe('categories of a year', () => {
	const base = { structure: false, benefactor: false, orderYears: [] as number[] };
	const annual = { year: 2026, nature: 'MEMBERSHIP' as const, category: 'ANNUAL' as const };
	const seasonal = { ...annual, category: 'SEASONAL' as const };
	it('lets annual win over seasonal in the same year', () => {
		expect(categoriesIn({ ...base, titles: [seasonal, annual] }, 2026)).toEqual(['ANNUAL']);
	});
	it('judges year by year', () => {
		const titles = [{ ...seasonal, year: 2025 }, annual];
		expect(categoriesIn({ ...base, titles }, 2025)).toEqual(['SEASONAL']);
		expect(categoriesIn({ ...base, titles }, 2026)).toEqual(['ANNUAL']);
		expect(categoriesIn({ ...base, titles }, 2027)).toEqual([]);
	});
	it('adds the benefactor mark to a member', () => {
		expect(categoriesIn({ ...base, benefactor: true, titles: [annual] }, 2026)).toEqual([
			'ANNUAL',
			'BENEFACTOR'
		]);
	});
	it('makes a client without membership a non-member for the year of the order', () => {
		expect(categoriesIn({ ...base, titles: [], orderYears: [2026] }, 2026)).toEqual(['NON_MEMBER']);
		expect(categoriesIn({ ...base, titles: [], orderYears: [2026] }, 2025)).toEqual([]);
		expect(categoriesIn({ ...base, titles: [annual], orderYears: [2026] }, 2026)).toEqual([
			'ANNUAL'
		]);
	});
});

describe('classification of titles', () => {
	it('knows the titles sold by OuiRésa', () => {
		const c = (type: string, title: string) => classify(type, title, ouiresaClassRules);
		expect(c('Cotisation club', 'Carte membre annuelle 2026')).toMatchObject({
			nature: 'MEMBERSHIP',
			category: 'ANNUAL'
		});
		expect(c('Cotisation club', 'Carte membre estival 2026')).toMatchObject({
			category: 'SEASONAL'
		});
		expect(c('Passeport Voile - FFV', 'Passeport voile')?.nature).toBe('LICENCE');
		expect(c('Licence Club FFVoile Jeune', 'Licence FFV - 18 ans')?.nature).toBe('LICENCE');
		expect(c('Autre chose', 'Inconnu')).toBeUndefined();
	});
});

describe('finding a person again', () => {
	it('ignores case, accents, hyphens and the order of the words', () => {
		expect(personKey('MARTIN Élodie-Anne', '2010-05-01')).toBe(
			personKey('elodie anne martin', '2010-05-01')
		);
		expect(personKey('Martin Alice', '2010-05-01')).not.toBe(
			personKey('Martin Alice', '2011-05-01')
		);
	});
	it('reads both date formats of the exports', () => {
		expect(isoBirthDate('01/05/2010')).toBe('2010-05-01');
		expect(isoBirthDate('2010-05-01')).toBe('2010-05-01');
		expect(isoBirthDate('31/02/2010')).toBe('');
		expect(isoBirthDate('')).toBe('');
	});
	it('computes an age on a day', () => {
		expect(ageOn('2010-05-01', '2026-04-30')).toBe(15);
		expect(ageOn('2010-05-01', '2026-05-01')).toBe(16);
		expect(ageOn('', '2026-05-01')).toBeUndefined();
	});
});
