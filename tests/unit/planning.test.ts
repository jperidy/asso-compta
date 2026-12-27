import { expect, it } from 'vitest';
import { freeOf, minutesToPlace, roomOf, trayOf } from '#lib/domain/planning';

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
	const tray = (dueDate: string, responsibleId: number | null = null) =>
		trayOf({ dueDate, responsibleId }, '2027-04-11');
	expect(tray('')).toBe('sans-date');
	expect(tray('2027-04-12', 1)).toBe('plus-tard');
	expect(tray('2027-04-11')).toBe('donner');
	expect(tray('2027-03-01', 1)).toBe('semaine');
});
