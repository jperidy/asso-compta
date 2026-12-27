import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { db } from '#lib/server/db';
import {
	refreshSchoolHolidays,
	refreshSchoolHolidaysIfDue,
	schoolHolidaysBetween,
	schoolHolidaysStatus
} from '#lib/server/services/school-holidays';
import records from '../fixtures/school-calendar.json';
import { freshDatabase } from './setup';

const today = '2027-01-10';
let context: Awaited<ReturnType<typeof freshDatabase>>;
const answer = (body: unknown, status = 200) =>
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(JSON.stringify(body), { status }))
	);

beforeAll(async () => {
	context = await freshDatabase();
	await db().organization.update({ where: { id: 1 }, data: { disabledModules: '' } });
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});
afterAll(() => context.dispose());

it('keeps a copy of the calendar, read once a month', async () => {
	answer({ results: records });
	await refreshSchoolHolidaysIfDue(today);
	expect(await schoolHolidaysBetween('2027-02-15', '2027-02-15')).toHaveLength(2);
	expect(vi.mocked(fetch).mock.calls[0]![0]).toContain('2026-2027');
	await refreshSchoolHolidaysIfDue('2027-02-08');
	expect(fetch).toHaveBeenCalledTimes(1);
	await refreshSchoolHolidaysIfDue('2027-02-09');
	expect(fetch).toHaveBeenCalledTimes(2);
	expect(await db().schoolHoliday.count()).toBe(
		new Set(
			records
				.filter((one) => one.population !== 'Enseignants')
				.map((one) => one.zones + one.start_date)
		).size
	);
});

it('keeps what is known when the calendar cannot be read, and says so', async () => {
	const count = await db().schoolHoliday.count();
	for (const [body, status] of [
		[{ results: [] }, 200],
		[{}, 503]
	] as const) {
		answer(body, status);
		await expect(refreshSchoolHolidays(today)).rejects.toThrow('gardées');
		expect(await db().schoolHoliday.count()).toBe(count);
	}
	expect((await schoolHolidaysStatus()).error).toContain('503');
	expect((await schoolHolidaysStatus()).day).toBe('2027-02-09');
});

it('asks nothing when it is off, or without the part that shows them', async () => {
	answer({ results: records });
	vi.stubEnv('SCHOOL_CALENDAR_URL', 'off');
	await refreshSchoolHolidaysIfDue('2028-01-01');
	expect(fetch).not.toHaveBeenCalled();
});
