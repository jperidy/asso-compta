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
	annualMinutes,
	leaveDaysFor,
	leaveEntitlement,
	leaveRights,
	formatDays,
	leavePeriod,
	sickShift,
	type Contract,
	type Day,
	cellState,
	cellText,
	enterCell,
	gapText,
	landing,
	monthWeeks,
	pickCell,
	needsReminder
} from '#lib/domain/worktime';

const contract: Contract = {
	kind: 'CDI',
	convention: 'SPORT',
	startDate: '2027-01-01',
	endDate: '',
	weeklyMinutes: 35 * 60,
	annualMinutes: 1582 * 60,
	modulated: true,
	leaveDays: 25,
	leaveStartMonth: 6,
	workDays: 5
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
		expect(annualMinutes([contract], 2027)).toBe(1582 * 60);
		const summer = { ...contract, startDate: '2027-07-01', endDate: '2027-08-31' };
		expect(annualMinutes([summer], 2027)).toBe(269 * 60);
		expect(leaveEntitlement([summer], leavePeriod(1, '2027-07-14'))).toBe(4);
	});

	it('counts leave from June, or from the month the contract sets', () => {
		expect(leavePeriod(6, '2027-05-31')).toEqual({ from: '2026-06-01', to: '2027-05-31' });
		expect(leavePeriod(6, '2027-06-01')).toEqual({ from: '2027-06-01', to: '2028-05-31' });
		expect(leavePeriod(1, '2027-05-31')).toEqual({ from: '2027-01-01', to: '2027-12-31' });
		expect(leavePeriod(9, '2027-05-31')).toEqual({ from: '2026-09-01', to: '2027-08-31' });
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

describe('other contracts and sick leave', () => {
	const alertsOf = (days: Day[], change: Partial<Contract>) =>
		checkRules(days, [{ ...contract, ...change }])
			.map((alert) => alert.text)
			.join();

	it('keeps an apprentice to eight hours a day', () => {
		expect(alertsOf(weeks([45]), { kind: 'APPRENTICE' })).toContain('8 h au plus');
	});

	it('limits the weeks at 44 hours without modulation', () => {
		const plain = { modulated: false };
		expect(alertsOf(weeks([44, 44, 44, 44, 40]), plain)).toContain('35 h au plus');
		expect(alertsOf(weeks([44, 44, 44, 44, 35]), plain)).not.toContain('35 h au plus');
		const often = Array.from({ length: 32 }, (_, index) => (index % 2 ? 35 : 44));
		expect(alertsOf(weeks(often), plain)).toContain('Plus de 15 semaines');
	});

	it('keeps a modulated part time within a third of its week', () => {
		const half = { weeklyMinutes: 24 * 60 };
		expect(alertsOf(weeks([24, 32, 16]), half)).toBe('');
		expect(alertsOf(weeks([35]), half)).toContain('reste sous 35 h');
		expect(alertsOf(weeks([33]), half)).toContain('32 h au plus');
		expect(alertsOf(weeks([15]), half)).toContain('16 h au moins');
		expect(alertsOf(weeks([5]), half)).toContain('2 h au moins');
	});

	it('weighs sick leave at the average week for the overtime threshold', () => {
		const sick = weeks([45]).map((day) => ({
			...day,
			absence: day.plannedMinutes ? 'SICK' : ''
		}));
		expect(sickShift(sick, [contract])).toBe(-10 * 60);
		expect(sickShift(sick, [{ ...contract, modulated: false }])).toBe(0);
	});

	it('averages a sick week over the days the team works', () => {
		const four = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((date) => ({
			date,
			plannedMinutes: 9 * 60,
			workedMinutes: null,
			absence: 'SICK'
		}));
		expect(sickShift(four, [contract])).toBe(28 * 60 - 36 * 60);
		expect(sickShift(four, [{ ...contract, workDays: 6 }])).toBe(
			Math.round((4 * 35 * 60) / 6) - 36 * 60
		);
	});

	it('starts again from a balance carried over', () => {
		const contracts = [{ ...contract, startDate: '2024-09-17', leaveDays: 30 }];
		const at = (hundredths: number, date: string, period: { from: string; to: string }) =>
			leaveRights(
				contracts,
				{ leaveBalanceHundredths: hundredths, leaveBalanceDate: date },
				period
			);
		const [y2026, y2027, y2028] = ['2026', '2027', '2028'].map((y) => leavePeriod(1, `${y}-07-01`));
		expect(at(0, '', y2027!)).toEqual({ days: 30, carried: null });
		expect(at(-900, '2026-12-31', y2026!).days).toBe(-9);
		expect(at(-900, '2026-12-31', y2027!)).toEqual({
			days: 21,
			carried: { date: '2026-12-31', days: -9, earned: 30 }
		});
		expect(at(-900, '2026-12-31', y2028!)).toEqual({ days: 30, carried: null });
		// In the middle of a period from June to May, it stands for what is left of it
		expect(at(1250, '2026-12-31', leavePeriod(6, '2027-03-01')).days).toBe(12.5);
		expect(at(1250, '2026-12-31', leavePeriod(6, '2027-07-01')).days).toBe(30);
		expect(['-9', '1', '12.5'].map((days) => formatDays(Number(days)))).toEqual([
			'−9 jours',
			'1 jour',
			'12,5 jours'
		]);
	});

	it('gives 25 days of leave over five days a week and 30 over six', () => {
		expect(leaveDaysFor(5)).toBe(25);
		expect(leaveDaysFor(6)).toBe(30);
		const saturdays = { ...contract, leaveDays: 30, workDays: 6 };
		expect(leaveEntitlement([saturdays], leavePeriod(6, '2027-07-14'))).toBe(30);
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

describe('the calendar', () => {
	const today = '2027-03-10';
	const day = (date: string, change: Partial<Day> = {}): Day => ({
		date,
		plannedMinutes: 420,
		workedMinutes: null,
		absence: '',
		...change
	});
	const director = { today, director: true };
	const employee = { today, director: false };

	it('never shows the plan of a day that has arrived', () => {
		expect(cellText(day('2027-03-09'), today)).toBe('');
		expect(cellText(day(today), today)).toBe('');
		expect(cellText(day('2027-03-11'), today)).toBe('7');
		expect(cellText(day('2027-03-09', { workedMinutes: 450 }), today)).toBe('7h30');
		expect(cellText(day('2027-03-09', { absence: 'SICK' }), today)).toBe('M');
		expect(cellState(day('2027-03-09'), today)).toBe('todo');
		expect(cellState(day(today), today)).toBe('today');
		expect(cellState(day('2027-03-11'), today)).toBe('planned');
		expect(cellState(day('2027-03-09', { plannedMinutes: 0 }), today)).toBe('off');
	});

	it('records what was done on a day that has arrived and plans a day to come', () => {
		expect(enterCell(day('2027-03-09'), '8h', employee).workedMinutes).toBe(480);
		expect(enterCell(day('2027-03-09', { workedMinutes: 420 }), '', employee).workedMinutes).toBe(
			null
		);
		expect(enterCell(day('2027-03-09'), 'c', employee)).toMatchObject({ absence: 'LEAVE' });
		expect(enterCell(day('2027-03-11'), '6', director)).toMatchObject({
			plannedMinutes: 360,
			workedMinutes: null
		});
		expect(enterCell(day('2027-03-11'), '', director).plannedMinutes).toBe(0);
		expect(enterCell(day('2027-03-11', { absence: 'LEAVE' }), '', director)).toMatchObject({
			plannedMinutes: 420,
			absence: ''
		});
		expect(enterCell(day('2027-03-11'), 'C', employee)).toMatchObject({ absence: 'LEAVE' });
		expect(() => enterCell(day('2027-03-11'), '6', employee)).toThrow('seule la direction');
		expect(() => enterCell(day('2027-03-09'), 'x', director)).toThrow('09/03/2027');
	});

	it('writes only what the person changed, the field before the list', () => {
		expect(pickCell('7', '7', '')).toBeUndefined();
		expect(pickCell('C', 'c', 'C')).toBeUndefined();
		expect(pickCell('', '7', '')).toBe('7');
		expect(pickCell('7', '7', 'C')).toBe('C');
		expect(pickCell('C', 'C', '')).toBe('');
		expect(pickCell('C', '7', 'C')).toBe('7');
		expect(pickCell('', '', null)).toBeUndefined();
	});

	it('says where the year ends, too many or not enough hours', () => {
		const days = [day('2027-03-09'), day('2027-03-10', { workedMinutes: 480 })];
		expect(landing(days, [], 900, 0)).toEqual({ minutes: 900, gap: 0 });
		expect(landing(days, [], 800, 40).gap).toBe(60);
		expect([gapText(60), gapText(-90), gapText(0)]).toEqual([
			'1 h de trop',
			'il manque 1 h 30',
			'pile le forfait'
		]);
	});

	it('lays a month out week by week', () => {
		const weeks = monthWeeks('2027-03');
		expect(weeks).toHaveLength(5);
		expect(weeks[0]![0]).toBe('2027-03-01');
		expect(weeks[4]).toEqual(['2027-03-29', '2027-03-30', '2027-03-31', null, null, null, null]);
	});
});

describe('evening reminder', () => {
	const day = { date: '2027-03-02', plannedMinutes: 420, workedMinutes: null, absence: '' };
	it('goes out when hours are expected and missing', () => {
		expect(needsReminder(day, true)).toBe(true);
	});
	it('stays quiet when disabled, entered, on leave or on a day without work', () => {
		expect(needsReminder(day, false)).toBe(false);
		expect(needsReminder({ ...day, workedMinutes: 420 }, true)).toBe(false);
		expect(needsReminder({ ...day, absence: 'LEAVE' }, true)).toBe(false);
		expect(needsReminder({ ...day, plannedMinutes: 0 }, true)).toBe(false);
	});
});
