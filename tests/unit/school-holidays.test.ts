import { describe, expect, it } from 'vitest';
import { dayText, readSchoolCalendar, schoolOn, schoolText } from '#lib/domain/school-holidays';
import records from '../fixtures/school-calendar.json';

const periods = readSchoolCalendar(records);
const find = (zone: string, startDate: string) =>
	periods.find((one) => one.zone === zone && one.startDate === startDate);

describe('the official school calendar', () => {
	it('is read in French time, without the day school starts again', () => {
		expect(find('A', '2026-10-17')).toMatchObject({
			label: 'Vacances de la Toussaint',
			endDate: '2026-11-01'
		});
		expect(find('C', '2027-02-06')!.endDate).toBe('2027-02-21');
	});

	it('keeps a single day, the dates of the pupils, and a summer known by its first day', () => {
		expect(find('B', '2027-05-07')!.endDate).toBe('2027-05-07');
		expect(find('A', '2027-07-03')!.endDate).toBe('2027-09-01');
		expect(find('A', '2028-07-04')).toMatchObject({
			label: 'Vacances d’Été',
			endDate: '2028-08-31'
		});
	});

	it('has one line for each zone and start, and ignores what it cannot read', () => {
		expect(new Set(periods.map((one) => one.zone + one.startDate)).size).toBe(periods.length);
		expect(
			readSchoolCalendar([
				{},
				{ zones: 'Corse', description: 'x', start_date: '2027-01-01', end_date: '2027-01-02' },
				{ zones: 'Zone A', description: 'x', start_date: 'soon', end_date: null }
			])
		).toEqual([]);
	});

	it('says which of the chosen zones are on holiday', () => {
		expect(schoolText(schoolOn(periods, '2027-02-20'))).toBe('Vacances zones A, B, C');
		expect(schoolText(schoolOn(periods, '2027-02-20', ['B']))).toBe('Vacances zone B');
		expect(schoolText(schoolOn(periods, '2027-03-20'))).toBe('');
	});

	it('describes a date, and says nothing beyond what is published', () => {
		// Easter Monday 2027 is on 29 March
		expect(dayText('2027-03-29', periods)).toBe('Jour férié (Lundi de Pâques).');
		expect(dayText('2027-04-12', periods)).toBe('Vacances de Printemps, zones A, C.');
		expect(dayText('2027-03-20', periods)).toBe('Hors vacances scolaires et jours fériés.');
		expect(dayText('2029-03-20', periods)).toBeUndefined();
		expect(dayText('2020-03-20', periods)).toBeUndefined();
	});
});
