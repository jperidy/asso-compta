import { describe, expect, it } from 'vitest';
import type { ActionFacts } from '#lib/domain/actions';
import {
	coversDay,
	eventDates,
	eventHealth,
	eventTemplates,
	offsetText,
	type EventFacts
} from '#lib/domain/team-events';

const today = '2027-04-06';
const event = (changes: Partial<EventFacts> = {}): EventFacts => ({
	id: 1,
	name: 'Régate',
	startDate: '2027-04-17',
	endDate: '',
	closedOn: '',
	cancelReason: '',
	...changes
});

let next = 1;
const make = (changes: Partial<ActionFacts> = {}): ActionFacts => ({
	id: next++,
	title: 'Baliser',
	nature: 'ORGANISATION',
	status: 'DOING',
	responsibleId: 1,
	dueDate: '2027-04-14',
	firstDueDate: '',
	dueMoves: 0,
	dueFollows: false,
	estimatedMinutes: 60,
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
	eventId: 1,
	waived: false,
	required: true,
	afterEvent: false,
	parentId: null,
	afterIds: [],
	slots: [],
	...changes
});

const health = (actions: ActionFacts[], about = event()) =>
	eventHealth(about, actions, {
		today,
		byId: new Map(actions.map((action) => [action.id, action])),
		isAway: () => false
	});

describe('whether an event will be ready', () => {
	it('is on time, then ready once everything before it is done', () => {
		expect(health([]).state).toBe('empty');
		expect(health([make()]).state).toBe('onTime');
		const done = make({ status: 'DONE', doneDate: today });
		expect(health([done, make({ status: 'CANCELLED', required: false })])).toMatchObject({
			state: 'ready',
			done: 1,
			before: [done.id]
		});
		expect(health([done, make({ afterEvent: true, dueDate: '2027-04-01' })]).state).toBe('ready');
	});

	it('is in danger when something it cannot do without is late or ends after it', () => {
		const late = health([make({ dueDate: '2027-04-04' })]);
		expect(late.state).toBe('danger');
		expect(late.concerns[0]!.text).toBe('« Baliser » : 2 jours de retard');
		expect(health([make({ dueDate: '2027-04-18' })]).state).toBe('danger');
		expect(health([make({ dueDate: '2027-04-04', required: false })]).state).toBe('watch');
	});

	it('is to be watched for a lack of someone, a date or a margin', () => {
		const text = (changes: Partial<ActionFacts>) => health([make(changes)]).concerns[0]?.text;
		expect(text({ responsibleId: null })).toContain('pas de responsable');
		expect(text({ dueDate: '' })).toContain('pas de date');
		expect(text({ dueDate: '2027-04-16' })).toContain('la veille, sans marge');
		expect(text({ dueDate: '2027-04-17' })).toContain('le jour même');
		expect(text({ dueDate: '2027-04-16', required: false })).toBeUndefined();
		expect(text({ status: 'WAIT', waitReason: 'mairie' })).toContain('en attente : mairie');
		const slow = make({ title: 'Réserver', dueDate: '2027-04-15' });
		const waiting = make({ afterIds: [slow.id], dueDate: '2027-04-10' });
		expect(health([slow, waiting]).concerns.map((c) => c.text)).toEqual([
			'« Baliser » attend une action qui finit plus tard'
		]);
	});

	it('puts the serious concerns first', () => {
		const list = health([make({ responsibleId: null }), make({ dueDate: '2027-04-01' })]).concerns;
		expect(list.map((concern) => concern.serious)).toEqual([true, false]);
	});

	it('waits to be closed once over, and says no more once closed or called off', () => {
		const over = { startDate: '2027-04-01', endDate: '2027-04-05' };
		expect(health([make()], event(over)).state).toBe('toClose');
		expect(health([make()], event({ ...over, endDate: today })).state).not.toBe('toClose');
		const late = make({ dueDate: '2027-04-01' });
		expect(health([late], event({ ...over, closedOn: today }))).toMatchObject({
			state: 'closed',
			concerns: []
		});
		expect(health([late], event({ cancelReason: 'Tempête' })).state).toBe('cancelled');
	});

	it('remembers what was dropped although it could not be', () => {
		const dropped = make({ status: 'CANCELLED' });
		expect(health([dropped, make({ status: 'DONE' })]).state).toBe('watch');
		expect(health([make({ status: 'CANCELLED', required: false }), make()]).state).toBe('onTime');
		expect(health([dropped, make({ status: 'CANCELLED', required: false })]).dropped).toEqual([
			dropped.id
		]);
	});
});

it('describes dates and distances', () => {
	expect(offsetText(0)).toBe('le jour même');
	expect(offsetText(-1)).toBe('1 jour avant');
	expect(offsetText(7)).toBe('7 jours après');
	expect(coversDay(event({ endDate: '2027-04-18' }), '2027-04-18')).toBe(true);
	expect(coversDay(event(), '2027-04-18')).toBe(false);
	expect(eventDates(event())).toBe('Samedi 17 avril 2027');
	expect(eventDates(event({ endDate: '2027-05-01' }))).toBe(
		'Du samedi 17 avril au samedi 1er mai 2027'
	);
	for (const { actions } of Object.values(eventTemplates)) {
		expect(actions.every((action) => action.afterEvent === action.offset > 0)).toBe(true);
	}
});
