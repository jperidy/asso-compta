import { describe, expect, it } from 'vitest';
import {
	choiceOf,
	firstTurn,
	isTurn,
	previewTurns,
	repetitionText,
	repetitions,
	ruleOf,
	turnAfter,
	type Repetition,
	type RepetitionChoice
} from '#lib/domain/repetition';

const rule = (changes: Partial<Repetition>): Repetition => ({
	repeatDays: 0,
	repeatMonths: 0,
	repeatWeekdays: '',
	repeatRank: 0,
	repeatUntil: '',
	...changes
});
const next = (one: Repetition, from: string, count = 4) =>
	Array.from({ length: count }, (_, index) => turnAfter(one, from, index + 1));

const answers: RepetitionChoice = {
	key: 'mois',
	every: 2,
	unit: 'semaine',
	weekdays: ['4', '2'],
	rank: -1,
	rankDay: '2',
	until: ''
};

describe('repetition', () => {
	it('comes back on several days of the week', () => {
		const days = rule({ repeatDays: 7, repeatWeekdays: '24' });
		// Tuesday 6 April 2027
		expect(next(days, '2027-04-06')).toEqual([
			'2027-04-08',
			'2027-04-13',
			'2027-04-15',
			'2027-04-20'
		]);
		// From a day that is not one of them
		expect(next(days, '2027-04-09', 2)).toEqual(['2027-04-13', '2027-04-15']);
	});

	it('skips weeks between two rounds', () => {
		const days = rule({ repeatDays: 14, repeatWeekdays: '24' });
		expect(next(days, '2027-04-06', 3)).toEqual(['2027-04-08', '2027-04-20', '2027-04-22']);
		expect(isTurn(days, '2027-04-06', '2027-04-13')).toBe(false);
		expect(isTurn(days, '2027-04-06', '2027-04-22')).toBe(true);
	});

	it('finds the last Tuesday, whatever the length of the month', () => {
		const last = rule({ repeatMonths: 1, repeatRank: -1, repeatWeekdays: '2' });
		expect(next(last, '2026-12-29', 3)).toEqual(['2027-01-26', '2027-02-23', '2027-03-30']);
		// Before the one of its own month, which comes first
		expect(next(last, '2026-12-05', 2)).toEqual(['2026-12-29', '2027-01-26']);
		expect(next({ ...last, repeatMonths: 3 }, '2026-12-29', 2)).toEqual([
			'2027-03-30',
			'2027-06-29'
		]);
	});

	it('finds the second Thursday, the last day and the first working day', () => {
		const ranked = (repeatRank: number, repeatWeekdays: string) =>
			rule({ repeatMonths: 1, repeatRank, repeatWeekdays });
		expect(next(ranked(2, '4'), '2027-04-08', 2)).toEqual(['2027-05-13', '2027-06-10']);
		expect(next(ranked(-1, '1234567'), '2027-01-31', 2)).toEqual(['2027-02-28', '2027-03-31']);
		// 1 May 2027 is a Saturday
		expect(next(ranked(1, '12345'), '2027-04-01', 2)).toEqual(['2027-05-03', '2027-06-01']);
	});

	it('gives the first date and shows the next ones, up to the last day', () => {
		const last = rule({ repeatMonths: 1, repeatRank: -1, repeatWeekdays: '2' });
		expect(firstTurn(last, '2027-04-06')).toBe('2027-04-27');
		expect(firstTurn(last, '2027-04-28')).toBe('2027-05-25');
		expect(firstTurn(rule({ repeatDays: 14, repeatWeekdays: '1' }), '2027-04-06')).toBe(
			'2027-04-12'
		);
		expect(previewTurns({ ...last, repeatUntil: '2027-05-25' }, '', '2027-04-06')).toEqual([
			'2027-04-27',
			'2027-05-25'
		]);
		expect(previewTurns(repetitions.mois, '', '2027-04-06')).toEqual([]);
		expect(previewTurns(repetitions.mois, '2027-01-31', '2027-01-01', 3)).toEqual([
			'2027-01-31',
			'2027-02-28',
			'2027-03-31'
		]);
	});

	it('keeps only the answers of the rhythm chosen, and gives them back', () => {
		expect(ruleOf(answers)).toEqual(rule({ repeatMonths: 1, repeatRank: -1, repeatWeekdays: '2' }));
		const weeks = ruleOf({ ...answers, key: 'autre', until: '2027-06-30' });
		expect(weeks).toEqual(
			rule({ repeatDays: 14, repeatWeekdays: '24', repeatUntil: '2027-06-30' })
		);
		expect(ruleOf({ ...answers, key: 'jour' })).toEqual(rule({ repeatDays: 1 }));
		expect(ruleOf({ ...answers, key: 'non', until: '2027-06-30' })).toEqual(rule({}));
		for (const one of [
			weeks,
			ruleOf(answers),
			rule({ repeatDays: 3 }),
			rule({ repeatMonths: 24 })
		]) {
			expect(ruleOf(choiceOf(one))).toEqual(one);
		}
	});

	it('says it in words', () => {
		const text = (changes: Partial<Repetition>) => repetitionText(rule(changes));
		expect(text({})).toBe('');
		expect(text({ repeatDays: 7, repeatWeekdays: '4' })).toBe('Tous les jeudis');
		expect(text({ repeatDays: 7, repeatWeekdays: '135' })).toBe(
			'Tous les lundis, mercredis et vendredis'
		);
		expect(text({ repeatDays: 7, repeatWeekdays: '12345' })).toBe('Du lundi au vendredi');
		expect(text({ repeatDays: 14, repeatWeekdays: '24' })).toBe(
			'Toutes les 2 semaines, le mardi et le jeudi'
		);
		expect(
			text({ repeatMonths: 1, repeatRank: -1, repeatWeekdays: '2', repeatUntil: '2027-06-30' })
		).toBe('Tous les mois, le dernier mardi, jusqu’au 30/06/2027');
		expect(text({ repeatMonths: 1, repeatRank: 1, repeatWeekdays: '1234567' })).toBe(
			'Tous les mois, le premier jour du mois'
		);
		expect(text({ repeatMonths: 24 })).toBe('Tous les 2 ans');
		expect(text({ repeatDays: 3 })).toBe('Tous les 3 jours');
		for (const { label, ...one } of Object.values(repetitions)) {
			expect(repetitionText(one)).toBe(label === 'Ne se répète pas' ? '' : label);
		}
	});
});
