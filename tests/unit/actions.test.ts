import { addDays } from '#lib/domain/dates';
import { addMonths } from '#lib/domain/repetition';
import { describe, expect, it } from 'vitest';
import {
	formatEffort,
	inPeriod,
	inSituation,
	initials,
	comingDates,
	comingWork,
	isLate,
	latenessText,
	missedDates,
	isPressing,
	minutesLeft,
	movedDue,
	nextDue,
	parseEffort,
	periodBounds,
	riskOf,
	wasDoneLate,
	type ActionFacts,
	type Around
} from '#lib/domain/actions';
import { capitalize, fullDay, longDay, monthName, shortDay } from '#lib/domain/day-names';

const today = '2027-04-06';

const make = (changes: Partial<ActionFacts> = {}): ActionFacts => ({
	id: 1,
	title: 'Réviser le moteur',
	nature: 'MAINTENANCE',
	status: 'TODO',
	responsibleId: 1,
	dueDate: '2027-04-20',
	firstDueDate: '',
	dueMoves: 0,
	dueFollows: false,
	estimatedMinutes: 120,
	waitReason: '',
	remindDate: '',
	doneDate: '',
	repeatDays: 0,
	rhythmDate: '',
	repeatMonths: 0,
	repeatWeekdays: '',
	repeatRank: 0,
	repeatUntil: '',
	firstEstimatedMinutes: 0,
	lateSince: '',
	repeatDay: 0,
	eventId: null,
	waived: false,
	required: false,
	afterEvent: false,
	parentId: null,
	afterIds: [],
	slots: [],
	...changes
});

const around = (others: ActionFacts[] = [], away: string[] = []): Around => ({
	today,
	byId: new Map(others.map((action) => [action.id, action])),
	isAway: (_, date) => away.includes(date)
});

describe('durations and dates of the actions', () => {
	it('reads the usual ways of writing a duration', () => {
		expect(parseEffort('45 min')).toBe(45);
		expect(parseEffort('2 h')).toBe(120);
		expect(parseEffort('3 h 30')).toBe(210);
		expect(parseEffort('1h05')).toBe(65);
		expect(parseEffort('1,5')).toBe(90);
		expect(parseEffort('40')).toBe(2400);
		expect(parseEffort('2h75')).toBeNull();
		expect(parseEffort('bientôt')).toBeNull();
		expect(parseEffort('2000 h')).toBeNull();
		expect([0, 45, 60, 65, 1500].map(formatEffort)).toEqual([
			'0 h',
			'45 min',
			'1 h',
			'1 h 05',
			'25 h'
		]);
	});

	it('repeats on the same day, or on the last day of a shorter month', () => {
		expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
		expect(addMonths('2027-11-15', 3)).toBe('2028-02-15');
		expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
		expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
		// Done late: the next one still counts from the planned date
		const done = make({ dueDate: '2027-04-01', doneDate: '2027-04-05', repeatMonths: 6 });
		expect(nextDue(done, today)).toBe('2027-10-01');
		expect(nextDue({ ...done, dueDate: '' }, today)).toBe('2027-10-05');
		// A short month does not pull the next ones back
		const february = make({ dueDate: '2027-02-28', repeatMonths: 1, repeatDay: 31 });
		expect(nextDue(february, '2027-03-01')).toBe('2027-03-31');
	});

	it('comes back every week or every day with hours, without catching up on those missed', () => {
		const weekly = make({ dueDate: '2027-04-02', repeatDays: 7 });
		expect(nextDue(weekly, '2027-04-02')).toBe('2027-04-09');
		expect(nextDue(weekly, '2027-04-20')).toBe('2027-04-23');
		const daily = make({ dueDate: '2027-04-09', repeatDays: 1 });
		const weekdays = (date: string) => ![0, 6].includes(new Date(date).getUTCDay());
		expect(nextDue(daily, '2027-04-09')).toBe('2027-04-10');
		expect(nextDue(daily, '2027-04-09', weekdays)).toBe('2027-04-12');
		expect(nextDue(daily, '2027-04-14', weekdays)).toBe('2027-04-14');
		expect(nextDue(daily, '2027-04-09', () => false)).toBe('2027-04-10');
		const yearly = make({ dueDate: '2025-05-01', repeatMonths: 12 });
		expect(nextDue(yearly, '2027-04-14')).toBe('2027-05-01');
	});

	it('keeps its rhythm when put off once, and says which turns were missed', () => {
		const monday = make({ dueDate: '2027-04-07', rhythmDate: '2027-04-05', repeatDays: 7 });
		expect(nextDue(monday, '2027-04-07')).toBe('2027-04-12');
		const rent = make({ dueDate: '2027-04-27', rhythmDate: '2027-04-05', repeatMonths: 1 });
		expect(nextDue(rent, '2027-04-27')).toBe('2027-05-05');
		// Never on or before the day it was put off to
		expect(nextDue({ ...monday, dueDate: '2027-04-14' }, '2027-04-09')).toBe('2027-04-19');
		const daily = make({ dueDate: '2027-04-01', repeatDays: 1 });
		const worked = (date: string) => date !== '2027-04-03';
		expect(missedDates(daily, '2027-04-05', '2027-04-05', worked)).toEqual([
			'2027-04-02',
			'2027-04-04'
		]);
		expect(missedDates(monday, '2027-04-12', '2027-04-07', worked)).toEqual([]);
	});

	it('announces the coming turns of a monthly action', () => {
		const last = make({
			dueDate: '2027-04-27',
			repeatMonths: 1,
			repeatRank: -1,
			repeatWeekdays: '2',
			repeatUntil: '2027-06-30'
		});
		const days = Array.from({ length: 150 }, (_, index) => addDays('2027-04-01', index));
		expect(comingDates(last, days, today)).toEqual(['2027-05-25', '2027-06-29']);
		expect(comingDates(make({ dueDate: '2027-01-31', repeatMonths: 3 }), days, today)).toEqual([
			'2027-04-30',
			'2027-07-31'
		]);
	});

	it('announces the work a short repetition will bring back', () => {
		const week = Array.from({ length: 7 }, (_, index) => addDays('2027-04-12', index));
		const works = (date: string) => date !== '2027-04-12';
		const weekly = make({
			dueDate: '2027-04-09',
			estimatedMinutes: 240,
			repeatDays: 7,
			slots: [
				{ date: '2027-04-06', minutes: 120 },
				{ date: '2027-04-07', minutes: 120 }
			]
		});
		// The same days a week later
		expect(comingWork(weekly, week, today, works)).toEqual([
			{ date: '2027-04-13', minutes: 120 },
			{ date: '2027-04-14', minutes: 120 }
		]);
		// Due on a day off: the last day with hours before it
		const monday = make({ dueDate: '2027-04-12', estimatedMinutes: 60, repeatDays: 7 });
		const rest = (date: string) => date !== '2027-04-19' && date !== '2027-04-18';
		expect(comingWork(monday, week, today, rest)).toEqual([{ date: '2027-04-17', minutes: 60 }]);
		const daily = make({ dueDate: '2027-04-09', estimatedMinutes: 30, repeatDays: 1 });
		expect(comingWork(daily, week, today, works)).toHaveLength(6);
		expect(comingWork({ ...daily, dueDate: '' }, week, today, works)).toEqual([]);
	});

	it('stays late once put off after being started', () => {
		const action = make({ status: 'DOING', dueDate: '2027-04-30', lateSince: '2027-04-01' });
		expect(isLate(action, '2027-04-06')).toBe(true);
		expect(latenessText(action, '2027-04-06')).toBe(
			'5 jours de retard, commencée puis reportée, prévue au départ le 1er avr., échéance le 30 avr.'
		);
		const planned = {
			...action,
			lateSince: '2027-04-07',
			estimatedMinutes: 120,
			slots: [{ date: '2027-04-08', minutes: 90 }]
		};
		expect(latenessText(planned, '2027-04-06', true)).toBe(
			'commencée puis reportée du 7 avr. au 8 avr., reste 2 h, échéance le 30 avr.'
		);
		expect(latenessText(make({ dueDate: '2027-04-04' }), '2027-04-06')).toBe('2 jours de retard');
		expect(wasDoneLate({ ...action, status: 'DONE', doneDate: '2027-04-08' })).toBe(true);
	});

	it('bounds the periods on whole weeks and months', () => {
		expect(periodBounds('semaine', today)).toEqual({ from: '2027-04-05', to: '2027-04-11' });
		expect(periodBounds('semaine-derniere', today).from).toBe('2027-03-29');
		expect(periodBounds('semaine-prochaine', today).to).toBe('2027-04-18');
		expect(periodBounds('mois', today)).toEqual({ from: '2027-04-01', to: '2027-04-30' });
		expect(periodBounds('mois-dernier', '2027-03-31')).toEqual({
			from: '2027-02-01',
			to: '2027-02-28'
		});
		expect(periodBounds('mois-prochain', '2027-12-15').from).toBe('2028-01-01');
	});

	it('shortens a name', () => {
		expect(initials('Camille Dorvel')).toBe('CD');
		expect(initials('Anne-Lise Farigol')).toBe('AL');
		expect(initials('')).toBe('');
	});
});

describe('late or about to be', () => {
	it('is late only while open and past its date', () => {
		expect(isLate(make({ dueDate: '2027-04-05' }), today)).toBe(true);
		expect(isLate(make({ dueDate: today }), today)).toBe(false);
		expect(isLate(make({ dueDate: '' }), today)).toBe(false);
		expect(isLate(make({ dueDate: '2027-04-05', status: 'DONE' }), today)).toBe(false);
		expect(
			wasDoneLate(make({ status: 'DONE', dueDate: '2027-04-01', doneDate: '2027-04-02' }))
		).toBe(true);
	});

	it('says why an action may slip', () => {
		const soon = make({ dueDate: '2027-04-10', status: 'DOING' });
		const risk = (changes: Partial<ActionFacts>, context = around()) =>
			riskOf({ ...soon, ...changes }, context);
		expect(risk({})).toBe('');
		expect(risk({ status: 'WAIT', waitReason: 'pièce', remindDate: today })).toBe(
			'en attente : pièce, relance à faire'
		);
		expect(risk({ responsibleId: null })).toBe('sans responsable');
		expect(risk({}, around([], ['2027-04-10']))).toBe('échéance pendant une absence');
		expect(risk({ slots: [{ date: '2027-04-12', minutes: 60 }] })).toContain('après l’échéance');
		expect(risk({ slots: [{ date: '2027-04-05', minutes: 60 }] })).toContain('est passé');
		expect(risk({ status: 'TODO' })).toBe('pas commencée, à 4 jours de l’échéance');
		expect(risk({ status: 'TODO', dueDate: today })).toContain('échéance aujourd’hui');
		expect(risk({ status: 'TODO', slots: [{ date: today, minutes: 60 }] })).toBe('');
		expect(risk({ dueDate: '2027-05-01', responsibleId: null })).toBe('');
		const before = make({ id: 2, title: 'Commander', dueDate: '2027-04-15' });
		expect(risk({ afterIds: [2] }, around([before]))).toBe('attend « Commander »');
		expect(risk({ afterIds: [2] }, around([{ ...before, status: 'DONE' }]))).toBe('');
		const second = { ...before, id: 3, title: 'Livrer', dueDate: '' };
		expect(risk({ afterIds: [2, 3] }, around([{ ...before, status: 'DONE' }, second]))).toBe(
			'attend « Livrer »'
		);
		expect(risk({ afterIds: [2, 3] }, around([before, second]))).toBe(
			'attend « Commander » et 1 autre action'
		);
		expect(risk({ afterIds: [2] }, around([{ ...before, status: 'CANCELLED' }]))).toBe(
			'« Commander », qu’elle attendait, est annulée'
		);
		expect(risk({ afterIds: [2] }, around([{ ...before, dueDate: '' }]))).toContain('attend');
		// Placed work that cannot be done, or too little of it, hides nothing
		const placed = { slots: [{ date: '2027-04-08', minutes: 30 }] };
		expect(risk(placed, around([], ['2027-04-08']))).toContain('à replacer');
		expect(risk({ ...placed, dueDate: '' }, around([], ['2027-04-08']))).toContain('à replacer');
		expect(risk(placed, { ...around(), hoursOn: () => 0 })).toContain('à replacer');
		expect(risk(placed, { ...around(), hoursOn: () => null })).toBe('');
		const tight = { ...around(), freeUntil: () => 60 };
		expect(risk({ ...placed, estimatedMinutes: 150 }, tight)).toBe(
			'reste 2 h à placer, 1 h libres d’ici l’échéance'
		);
		expect(risk({ ...placed, estimatedMinutes: 90 }, tight)).toBe('');
		// A colleague learns that something is wrong, not that someone is away
		const seen = { ...around([], ['2027-04-10']), isPrivate: () => true };
		expect(risk({}, seen)).toBe('à vérifier avec son responsable');
		expect(risk({ responsibleId: null }, seen)).toBe('sans responsable');
		// Alone, the warning would give the absence away
		const away = { slots: [{ date: '2027-04-10', minutes: 30 }], dueDate: '' };
		expect(risk(away, seen)).toBe('');
		expect(risk({ ...away, dueDate: '2027-04-11' }, seen)).toBe('à vérifier avec son responsable');
	});

	it('brings back what needs someone today', () => {
		expect(isPressing(make({ dueDate: today }), today)).toBe(true);
		expect(isPressing(make({ status: 'WAIT', remindDate: today }), today)).toBe(true);
		expect(isPressing(make({ status: 'WAIT', remindDate: '2027-04-07' }), today)).toBe(false);
		expect(isPressing(make({ slots: [{ date: '2027-04-01', minutes: 30 }] }), today)).toBe(true);
		expect(isPressing(make(), today)).toBe(false);
		expect(isPressing(make({ dueDate: today, status: 'CANCELLED' }), today)).toBe(false);
	});
});

describe('due date, work left and filters', () => {
	it('keeps the first due date and counts the moves', () => {
		const first = make();
		expect(movedDue(first, '2027-04-20')).toEqual({});
		const once = { ...first, ...movedDue(first, '2027-05-01') };
		expect(once).toMatchObject({ dueDate: '2027-05-01', firstDueDate: '2027-04-20', dueMoves: 1 });
		expect({ ...once, ...movedDue(once, '2027-05-10') }).toMatchObject({
			firstDueDate: '2027-04-20',
			dueMoves: 2
		});
		expect(movedDue(make({ dueDate: '' }), '2027-05-01')).toEqual({
			dueDate: '2027-05-01',
			dueFollows: false,
			repeatDay: 0,
			rhythmDate: ''
		});
	});

	it('counts what is still to be placed', () => {
		expect(minutesLeft(make({ slots: [{ date: today, minutes: 45 }] }))).toBe(75);
		expect(minutesLeft(make({ slots: [{ date: today, minutes: 500 }] }))).toBe(0);
		expect(minutesLeft(make({ status: 'DONE' }))).toBe(0);
	});

	it('sorts actions by situation', () => {
		const is = (situation: Parameters<typeof inSituation>[1], changes: Partial<ActionFacts>) =>
			inSituation(make(changes), situation, around());
		expect(is('week', { dueDate: '2027-04-11' })).toBe(true);
		expect(is('week', { dueDate: '2027-04-12' })).toBe(false);
		expect(is('unassigned', { responsibleId: null })).toBe(true);
		expect(is('undated', { dueDate: '' })).toBe(true);
		expect(is('late', { dueDate: '2027-04-01' })).toBe(true);
		expect(is('risk', { dueDate: '2027-04-08' })).toBe(true);
		expect(is('open', { status: 'DONE' })).toBe(false);
		expect(is('DONE', { status: 'DONE' })).toBe(true);
	});

	it('filters on the due date, the day it was done or the work planned', () => {
		const week = { from: '2027-04-05', to: '2027-04-11' };
		const action = make({
			dueDate: '2027-04-20',
			doneDate: '2027-04-07',
			slots: [{ date: '2027-04-11', minutes: 60 }]
		});
		expect(inPeriod(action, { ...week, by: 'echeance' })).toBe(false);
		expect(inPeriod(action, { ...week, by: 'realisation' })).toBe(true);
		expect(inPeriod(action, { ...week, by: 'travail' })).toBe(true);
		expect(inPeriod(action, { from: '', to: '2027-04-30', by: 'echeance' })).toBe(true);
		expect(inPeriod(make({ dueDate: '' }), { from: '', to: '', by: 'echeance' })).toBe(true);
		expect(inPeriod(make({ dueDate: '' }), { ...week, by: 'echeance' })).toBe(false);
	});
});

it('names the days the French way', () => {
	expect([shortDay('2027-01-01'), shortDay('2027-04-11'), shortDay('')]).toEqual([
		'1er janv.',
		'11 avr.',
		'sans date'
	]);
	expect(longDay('2027-05-01')).toBe('samedi 1er mai');
	expect(fullDay('2027-05-01')).toBe('samedi 1er mai 2027');
	expect(monthName('2027-04-01')).toBe('avril 2027');
	expect(capitalize(longDay('2027-04-21'))).toBe('Mercredi 21 avril');
});
