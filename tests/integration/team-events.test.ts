import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { repetitions } from '#lib/domain/repetition';
import { serializeAccess } from '#lib/domain/permissions';
import { db } from '#lib/server/db';
import {
	createAction,
	finishAction,
	updateAction,
	type ActionInput
} from '#lib/server/services/actions';
import { listMembers, type Reader } from '#lib/server/services/team';
import { loadBoard } from '#lib/server/services/team-board';
import {
	actionsOf,
	cancelEvent,
	closeEvent,
	createEvent,
	healthOf,
	modelActions,
	updateEvent
} from '#lib/server/services/team-events';
import { freshDatabase } from './setup';

const today = '2027-04-06';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let director: Reader;
let lea: Reader;
let leaId: number;

const user = async (name: string, level: string): Promise<Reader> => {
	const access = serializeAccess({ actions: level });
	const row = await db().user.create({
		data: { email: `${name}@example.org`, name, access }
	});
	return { id: row.id, name, access };
};

const input = (changes: Partial<ActionInput> = {}): ActionInput => ({
	title: 'Baliser',
	description: '',
	nature: 'ORGANISATION',
	personId: leaId,
	dueDate: '2027-05-10',
	estimatedMinutes: 60,
	watcherIds: [],
	eventId: null,
	role: 'required',
	repetition: repetitions.non,
	afterIds: [],
	...changes
});

const event = (changes = {}) => ({
	name: 'Régate',
	startDate: '2027-05-22',
	endDate: '',
	responsibleId: leaId,
	...changes
});

const of = async (eventId: number) =>
	actionsOf(await loadBoard(director, today), eventId).sort((a, b) => a.id - b.id);

const done = { doneDate: today, spentMinutes: null, comment: '' };

beforeAll(async () => {
	context = await freshDatabase();
	director = await user('Robin', 'write');
	lea = await user('Léa', 'limited');
	leaId = (await listMembers()).find((member) => member.name === 'Léa')!.id;
});

afterAll(() => context.dispose());

describe('events', () => {
	it('are created by the direction only, from a ready-made list or not', async () => {
		await expect(createEvent(lea, event(), null)).rejects.toThrow('direction');
		await expect(createEvent(director, event({ endDate: '2027-05-01' }), null)).rejects.toThrow(
			'avant le début'
		);
		const { id, count } = await createEvent(director, event(), { template: 'competition' });
		const actions = await of(id);
		expect(actions).toHaveLength(count);
		expect(actions[0]).toMatchObject({
			dueDate: '2027-04-08',
			required: true,
			responsibleId: null,
			watcherIds: [leaId]
		});
		expect(actions.at(-1)).toMatchObject({ dueDate: '2027-05-29', afterEvent: true });
		expect((await createEvent(director, event(), null)).count).toBe(0);
	});

	it('take their due dates along when moved, and what has to be done again', async () => {
		const { id } = await createEvent(director, event(), null);
		const open = await createAction(director, input({ eventId: id }));
		const undated = await createAction(director, input({ eventId: id, dueDate: '' }));
		const booked = await createAction(director, input({ eventId: id, title: 'Réserver' }));
		await finishAction(lea, booked.id, done, today);
		await db().teamActionSlot.create({
			data: { actionId: booked.id, date: '2027-04-02', minutes: 30 }
		});
		for (const date of ['2027-04-01', '2027-04-20']) {
			await db().teamActionSlot.create({ data: { actionId: open.id, date, minutes: 30 } });
		}
		const moved = event({ startDate: '2027-05-29' });
		await updateEvent(director, id, event({ name: 'Régate bis' }), { shift: true, redoIds: [] });
		expect((await of(id))[0]!.dueDate).toBe('2027-05-10');
		const answer = await updateEvent(
			director,
			id,
			moved,
			{ shift: true, redoIds: [booked.id] },
			today
		);
		expect(answer.moved).toBe(1);
		const [first, second, third] = await of(id);
		expect(first).toMatchObject({
			id: open.id,
			dueDate: '2027-05-17',
			// It followed its event: nobody put it off
			dueMoves: 0,
			movedOn: today,
			slots: [{ date: '2027-04-01', minutes: 30 }]
		});
		expect(second).toMatchObject({ id: undated.id, dueDate: '' });
		expect(third).toMatchObject({ status: 'TODO', dueDate: '2027-05-17', doneDate: '', slots: [] });
		// The next edition counts from the date the event finally had
		expect(modelActions(await loadBoard(director, today), { eventId: id })[0]!.offset).toBe(-12);
	});

	it('open the main action again with a sub-action to redo', async () => {
		const { id } = await createEvent(director, event(), null);
		const parent = await createAction(director, input({ eventId: id }));
		const child = await createAction(director, input({ dueDate: '2027-05-01' }), parent.id);
		for (const one of [child, parent]) await finishAction(lea, one.id, done, today);
		const redoIds = [child.id];
		await updateEvent(director, id, event({ startDate: '2027-05-23' }), { shift: true, redoIds });
		expect((await of(id)).map((one) => one.status)).toEqual(['TODO', 'TODO']);
	});

	it('are closed once over, by the lead or the direction, and serve the next edition', async () => {
		const { id } = await createEvent(director, event({ startDate: '2027-04-05' }), null);
		const parent = await createAction(
			director,
			input({ eventId: id, dueDate: '2027-04-01', title: 'Recruter' })
		);
		const child = await createAction(
			director,
			input({ dueDate: '2027-03-30', title: 'Relancer' }),
			parent.id
		);
		const after = await createAction(
			director,
			input({
				eventId: id,
				dueDate: '2027-04-12',
				title: 'Bilan',
				role: 'after',
				afterIds: [parent.id]
			})
		);
		const yearly = await createAction(
			director,
			input({ eventId: id, dueDate: '2027-04-02', title: 'Gilets', repetition: repetitions.an })
		);
		for (const one of [child, parent, yearly]) await finishAction(lea, one.id, done, today);
		await expect(
			closeEvent(lea, id, { keepNote: '', changeNote: '' }, '2027-04-05')
		).rejects.toThrow('pas encore passé');
		await closeEvent(lea, id, { keepNote: 'Le briefing', changeNote: 'Réserver plus tôt' }, today);
		await expect(updateEvent(director, id, event(), { shift: true, redoIds: [] })).rejects.toThrow(
			'terminé'
		);
		await expect(createAction(director, input({ eventId: id }))).rejects.toThrow('terminé');

		const model = modelActions(await loadBoard(director, today), { eventId: id });
		expect(model.map((one) => [one.title, one.offset])).toEqual([
			['Relancer', -6],
			['Recruter', -4],
			['Gilets', -3],
			['Bilan', 7]
		]);
		const next = await createEvent(director, event({ startDate: '2028-04-10' }), { eventId: id });
		const copies = await of(next.id);
		const copy = (title: string) => copies.find((one) => one.title === title)!;
		expect(copies).toHaveLength(4);
		expect(copy('Relancer')).toMatchObject({
			dueDate: '2028-04-04',
			parentId: copy('Recruter').id,
			status: 'TODO',
			responsibleId: leaId
		});
		expect(copy('Bilan')).toMatchObject({ afterIds: [copy('Recruter').id], afterEvent: true });
		// The yearly one was already planned by its repetition: joined, not doubled
		expect(copy('Gilets')).toMatchObject({ dueDate: '2028-04-02', required: true });
		expect(await db().teamAction.count({ where: { title: 'Gilets' } })).toBe(2);
		expect((await of(id)).map((one) => one.id)).toContain(after.id);
	});

	it('take their unfinished actions with them when called off, those about equipment aside', async () => {
		const { id } = await createEvent(director, event(), null);
		const parent = await createAction(director, input({ eventId: id }));
		const child = await createAction(director, input(), parent.id);
		const engine = await createAction(director, input({ eventId: id, title: 'Moteur' }));
		const finished = await createAction(director, input({ eventId: id }));
		await finishAction(lea, finished.id, done, today);
		const boat = await db().equipment.create({
			data: { name: 'Bateau de sécurité', reference: 'B-1' }
		});
		await db().equipmentEvent.create({
			data: {
				equipmentId: boat.id,
				date: '2027-05-10',
				kind: 'MAINTENANCE',
				label: 'Moteur',
				planned: true,
				actionId: engine.id
			}
		});
		await createAction(
			director,
			input({ title: 'Contrôle', repetition: repetitions.an, eventId: id })
		);
		await expect(cancelEvent(director, id, ' ', today)).rejects.toThrow('pourquoi');
		await expect(cancelEvent(lea, id, 'Tempête', today)).rejects.toThrow('direction');
		expect(await cancelEvent(director, id, 'Tempête', today)).toEqual({ kept: 1, dropped: 3 });
		const board = await loadBoard(director, today);
		const next = [...board.actions.values()].find(
			(one) => one.title === 'Contrôle' && one.status === 'TODO'
		);
		expect(next).toMatchObject({ dueDate: '2028-05-10', eventId: null });
		expect(board.actions.get(child.id)!.status).toBe('CANCELLED');
		expect(board.actions.get(engine.id)).toMatchObject({ status: 'TODO', eventId: null });
		expect(board.actions.get(finished.id)!.eventId).toBe(id);
		expect(healthOf(board, board.events.get(id)!).state).toBe('cancelled');
	});

	it('pass to the sub-actions of an action moved to another event', async () => {
		const first = await createEvent(director, event(), null);
		const second = await createEvent(director, event({ name: 'Stage' }), null);
		const parent = await createAction(director, input({ eventId: first.id }));
		const child = await createAction(director, input(), parent.id);
		await updateAction(director, parent.id, input({ eventId: second.id }));
		expect((await of(second.id)).map((one) => one.id)).toEqual([parent.id, child.id]);
	});
});
