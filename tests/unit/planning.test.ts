import { expect, it } from 'vitest';
import {
	asksIfStarted,
	freeOf,
	isMovable,
	minutesToPlace,
	replan,
	roomOf,
	trayOf
} from '#lib/domain/planning';

const day = (planned: number | null, reserved = 0, placed = 0) => ({ planned, reserved, placed });

it('counts what is free on a day from the hours planned that day', () => {
	expect(roomOf(day(420, 180))).toBe(240);
	expect(roomOf(day(120, 180))).toBe(0);
	expect(freeOf(day(420, 180, 300))).toBe(-60);
	expect(freeOf(day(null, 60, 300))).toBeNull();
});

it('takes what is free, an hour on a full day, everything for a volunteer', () => {
	expect(minutesToPlace(300, day(420, 180))).toBe(240);
	expect(minutesToPlace(120, day(420, 180))).toBe(120);
	expect(minutesToPlace(300, day(420, 0, 420))).toBe(60);
	expect(minutesToPlace(30, day(420, 0, 480))).toBe(30);
	expect(minutesToPlace(900, day(null))).toBe(900);
});

it('sorts what waits by the week shown', () => {
	const tray = (dueDate: string, responsibleId: number | null = null, lateSince = '') =>
		trayOf({ dueDate, responsibleId, lateSince }, '2027-04-11');
	expect(tray('')).toBe('sans-date');
	expect(tray('2027-04-12', 1)).toBe('plus-tard');
	expect(tray('2027-04-20', 1, '2027-04-05')).toBe('semaine');
	expect(tray('2027-04-11')).toBe('donner');
	expect(tray('2027-03-01', 1)).toBe('semaine');
});

it('plans the time left of a started action again', () => {
	const today = '2027-04-06';
	const plan = (slots: [string, number][], remaining: number, from: string, estimated = 180) =>
		replan(
			slots.map(([date, minutes]) => ({ date, minutes })),
			{ estimated, remaining, from, to: '2027-04-08', today }
		);
	const days = ({ slots }: ReturnType<typeof plan>) =>
		slots.map(({ date, minutes }) => [date, minutes]);

	// Yesterday keeps what was planned, the rest goes to the new day
	const late = plan([['2027-04-05', 180]], 60, '2027-04-05');
	expect(days(late)).toEqual([
		['2027-04-05', 180],
		['2027-04-08', 60]
	]);
	expect(late.estimatedMinutes).toBe(240);

	// Today keeps what was done
	const now = plan([[today, 180]], 60, today);
	expect(days(now)).toEqual([
		[today, 120],
		['2027-04-08', 60]
	]);
	expect(now.estimatedMinutes).toBe(180);

	// Longer than expected
	expect(days(plan([[today, 180]], 300, today))).toEqual([['2027-04-08', 300]]);

	// What had no day yet does not land on the new one
	const long = plan([[today, 120]], 1140, today, 1200);
	expect(long.moved).toBe(120);
	expect(long.estimatedMinutes).toBe(1200);

	// Other days to come already hold some of it
	const spread: [string, number][] = [
		[today, 60],
		['2027-04-07', 60],
		['2027-04-09', 60]
	];
	expect(days(plan(spread, 90, today))).toEqual([
		['2027-04-07', 30],
		[today, 60],
		['2027-04-08', 60]
	]);
	expect(plan(spread, 200, '').slots).toHaveLength(3);
	expect(plan(spread, 200, '').estimatedMinutes).toBe(200);
	expect(days(plan(spread, 60, ''))).toEqual([[today, 60]]);
});

it('asks whether the work was started only when it may have been', () => {
	const today = '2027-04-06';
	const action = { status: 'TODO' as const, slots: [{ date: '2027-04-08', minutes: 60 }] };
	const asks = (from: string, to: string, changes = {}) =>
		asksIfStarted({ ...action, ...changes }, from, to, today);
	expect(asks('2027-04-08', '2027-04-09')).toBe(false);
	expect(asks('2027-04-08', '2027-04-09', { status: 'DOING' })).toBe(true);
	expect(asks('2027-04-08', '2027-04-07', { status: 'DOING' })).toBe(false);
	expect(asks(today, '2027-04-07')).toBe(true);
	expect(asks('2027-04-05', today)).toBe(true);
	expect(asks('2027-04-08', '2027-04-09', { slots: [{ date: '2027-04-05', minutes: 30 }] })).toBe(
		true
	);
});

it('leaves the past days of an action already put off where they are', () => {
	const today = '2027-04-06';
	const slots = [
		{ date: '2027-04-04', minutes: 60 },
		{ date: '2027-04-05', minutes: 60 }
	];
	expect(isMovable({ lateSince: '', slots }, '2027-04-04', today)).toBe(true);
	expect(isMovable({ lateSince: '2027-04-04', slots }, '2027-04-04', today)).toBe(false);
	expect(isMovable({ lateSince: '2027-04-04', slots }, '2027-04-05', today)).toBe(true);
	const spread = [today, '2027-04-08'].map((date) => ({ date, minutes: 60 }));
	expect(isMovable({ lateSince: today, slots: spread }, today, today)).toBe(false);
	expect(isMovable({ lateSince: '2027-04-04', slots: spread }, today, today)).toBe(true);
});
