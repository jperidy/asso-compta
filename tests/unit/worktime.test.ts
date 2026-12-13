import { describe, expect, it } from 'vitest';
import {
	checkRules,
	formatDuration,
	parseDuration,
	patternDays,
	publicHolidays,
	rebalance,
	weekNumber,
	weekStart,
	yearRights,
	type Contract,
	type Day
} from '#lib/domain/worktime';

const contract: Contract = {
	kind: 'CDI',
	convention: 'SPORT',
	startDate: '2027-01-01',
	endDate: '',
	weeklyMinutes: 35 * 60,
	annualMinutes: 1582 * 60,
	modulated: true,
	leaveDays: 25
};

/** Weeks of the same hours a day, Monday to Friday unless told otherwise, from 4 January 2027 */
const weeks = (hours: number[], days = 5): Day[] =>
	hours.flatMap((hour, week) =>
		patternDays(
			new Date(Date.UTC(2027, 0, 4 + week * 7)).toISOString().slice(0, 10),
			new Date(Date.UTC(2027, 0, 10 + week * 7)).toISOString().slice(0, 10),
			Array.from({ length: 7 }, (_, day) => (day < days ? (hour * 60) / days : 0))
		).map((day) => ({ ...day, workedMinutes: null, absence: '' }))
	);
const texts = (days: Day[]) => checkRules(days, [contract]).map((alert) => alert.text);

describe('durations and dates', () => {
	it('reads hours however they are written', () => {
		expect(['7', '7,5', '7h30', '7:30', '7 h', ''].map((text) => parseDuration(text))).toEqual([
			420,
			450,
			450,
			450,
			420,
			null
		]);
		expect(['25', '7h75', 'sept'].map((text) => parseDuration(text))).toEqual([
			undefined,
			undefined,
			undefined
		]);
		expect([parseDuration('35', 48), parseDuration('35')]).toEqual([2100, undefined]);
		expect([420, 450, -135, 0].map(formatDuration)).toEqual(['7 h', '7 h 30', '-2 h 15', '0 h']);
	});

	it('numbers weeks as ISO 8601 does and knows the holidays', () => {
		expect(weekStart('2027-01-03')).toBe('2026-12-28');
		expect([weekNumber('2027-01-03'), weekNumber('2027-01-04')]).toEqual([53, 1]);
		const holidays = publicHolidays(2027);
		expect(holidays.size).toBe(11);
		expect(holidays.get('2027-03-29')).toBe('Lundi de Pâques');
		expect(holidays.get('2027-05-06')).toBe('Ascension');
	});

	it('shares the hours and leave of a year between contracts', () => {
		expect(yearRights([contract], 2027)).toEqual({ annualMinutes: 1582 * 60, leaveDays: 25 });
		const summer = { ...contract, startDate: '2027-07-01', endDate: '2027-08-31' };
		expect(yearRights([summer], 2027)).toEqual({ annualMinutes: 269 * 60, leaveDays: 4 });
	});
});

describe('sport convention', () => {
	it('lets an ordinary year through', () => {
		expect(texts(weeks([35, 35, 40, 35]))).toEqual([]);
	});

	it('limits the day, the week and the days in a row', () => {
		expect(texts(weeks([50], 5)).join()).toContain('48 h au plus');
		expect(texts(weeks([22], 2)).join()).toContain('à titre exceptionnel');
		expect(texts(weeks([13], 1)).join()).toContain('12 h au plus');
		expect(texts(weeks([35], 7)).join()).toContain('7 jours travaillés');
	});

	it('limits the high weeks and asks for two quiet ones between them', () => {
		expect(texts(weeks(Array(9).fill(42))).join()).toContain('Plus de 8 semaines hautes');
		expect(texts(weeks([42, 35, 42])).join()).toContain('Moins de 2 semaines');
		expect(texts(weeks([42, 35, 35, 42]))).toEqual([]);
	});

	it('limits the average over twelve weeks and the weeks at 48 hours', () => {
		expect(texts(weeks(Array(12).fill(45))).join()).toContain('Moyenne de 45 h');
		const busy = Array.from({ length: 30 }, (_, index) => (index % 2 ? 0 : 48));
		expect(texts(weeks(busy, 6)).join()).toContain('Plus de 14 semaines à 48 h');
	});

	it('keeps an unmodulated contract to its weekly hours', () => {
		const alerts = checkRules(weeks([37]), [{ ...contract, modulated: false }]);
		expect(alerts[0]?.text).toContain('au-delà des 35 h');
	});
});

describe('rebalancing the planned days', () => {
	const days = ['2027-03-01', '2027-03-02', '2027-03-03'].map((date) => ({
		date,
		plannedMinutes: 420
	}));

	it('shares what is left in proportion, by quarters of an hour', () => {
		const result = rebalance(days, 1100);
		expect(result.reduce((sum, day) => sum + day.plannedMinutes, 0)).toBe(1095);
		expect(result.every((day) => day.plannedMinutes % 15 === 0)).toBe(true);
	});

	it('never goes beyond ten hours a day, nor below nothing', () => {
		expect(rebalance(days, 5000).map((day) => day.plannedMinutes)).toEqual([600, 600, 600]);
		expect(rebalance(days, -60).map((day) => day.plannedMinutes)).toEqual([0, 0, 0]);
	});
});
