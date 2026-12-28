import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { repetitions } from '#lib/domain/repetition';
import { serializeAccess } from '#lib/domain/permissions';
import { db } from '#lib/server/db';
import {
	cancelAction,
	createAction,
	finishAction,
	reopenAction,
	updateAction,
	type ActionInput
} from '#lib/server/services/actions';
import {
	completeMaintenance,
	operations,
	planMaintenance,
	removeEvent,
	saveEvent
} from '#lib/server/services/inventory';
import type { Reader } from '#lib/server/services/team';
import { createEvent, updateEvent } from '#lib/server/services/team-events';
import { freshDatabase } from './setup';

const today = '2027-04-06';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let director: Reader;
let yanis: Reader;
let boats: number[];

const user = async (name: string, access: Parameters<typeof serializeAccess>[0]) => {
	const text = serializeAccess(access);
	const row = await db().user.create({
		data: { email: `${name}@example.org`, name, access: text }
	});
	return { id: row.id, name, access: text };
};
const input = (changes: Partial<ActionInput> = {}): ActionInput => ({
	title: 'Révision des moteurs',
	description: '',
	nature: 'MAINTENANCE',
	personId: null,
	dueDate: '2027-05-10',
	estimatedMinutes: 60,
	watcherIds: [],
	eventId: null,
	role: 'useful',
	repetition: repetitions.non,
	afterIds: [],
	equipmentIds: boats,
	...changes
});
const lines = (actionId: number | null, planned = true) =>
	db().equipmentEvent.findMany({
		where: { actionId, planned },
		orderBy: { equipmentId: 'asc' },
		select: { id: true, equipmentId: true, date: true, label: true, notes: true }
	});
const status = async (id: number) =>
	(await db().teamAction.findUniqueOrThrow({ where: { id } })).status;
const done = { doneDate: '2027-04-05', spentMinutes: null, comment: 'Bougies changées' };

beforeAll(async () => {
	context = await freshDatabase();
	await db().organization.update({ where: { id: 1 }, data: { disabledModules: '' } });
	director = await user('Robin', { actions: 'write', materiel: 'write' });
	yanis = await user('Yanis', { actions: 'limited' });
	boats = [];
	for (const reference of ['B-1', 'B-2']) {
		const boat = await db().equipment.create({ data: { name: `Bateau ${reference}`, reference } });
		boats.push(boat.id);
	}
});
afterAll(() => context.dispose());

describe('a maintenance entrusted to someone', () => {
	it('is taken over from the inventory, which then follows the action', async () => {
		const plan = { date: '2027-05-01', kind: 'CHECK', label: 'Moteurs', notes: 'Huile' } as const;
		await planMaintenance(plan, boats, today);
		const before = await lines(null);
		const { id } = await createAction(director, input({ maintenanceId: before[0]!.id }));
		const linked = await lines(id);
		expect(linked.map((line) => line.id)).toEqual(before.map((line) => line.id));
		expect(linked[0]).toMatchObject({ date: '2027-05-10', label: 'Révision des moteurs' });
		expect((await operations())[0]!.action).toEqual({ id, responsible: '' });
		await expect(
			saveEvent(
				boats[0]!,
				{ ...plan, costCents: null, purchaseId: null, transactionId: null },
				linked[0]!.id
			)
		).rejects.toThrow('confiée');

		await updateAction(director, id, input({ dueDate: '2027-05-20', equipmentIds: undefined }));
		expect((await lines(id)).map((line) => line.date)).toEqual(['2027-05-20', '2027-05-20']);
		await expect(updateAction(director, id, input({ dueDate: '' }))).rejects.toThrow('échéance');

		await finishAction(director, id, done, today);
		expect(await lines(id)).toEqual([]);
		expect((await lines(id, false))[0]).toMatchObject({
			date: '2027-04-05',
			notes: 'Huile\nBougies changées'
		});
		await reopenAction(director, id);
		expect((await lines(id)).map((line) => line.date)).toEqual(['2027-05-20', '2027-05-20']);
		await cancelAction(director, id, { reason: 'Vendus', skip: false }, today);
		// Free to be entrusted again, and taken back when the action is opened again
		expect((await operations())[0]!.action).toBeNull();
		await reopenAction(director, id);
		expect((await operations())[0]!.action).toMatchObject({ id });
		await expect(removeEvent(boats[0]!, linked[0]!.id)).rejects.toThrow('confiée');
		await cancelAction(director, id, { reason: 'Vendus', skip: false }, today);
		const other = await createAction(director, input({ maintenanceId: linked[0]!.id }));
		expect(await lines(other.id)).toHaveLength(2);
		await expect(createAction(director, input({ maintenanceId: linked[0]!.id }))).rejects.toThrow(
			'déjà confiée'
		);
		await db().teamAction.deleteMany();
		await db().equipmentEvent.deleteMany();
	});

	it('ends with the last one noted in the inventory, and comes back at the next repetition', async () => {
		const { id } = await createAction(director, input({ repetition: repetitions.an }));
		const [first, second] = await lines(id);
		const note = {
			date: '2027-04-05',
			costCents: 1000,
			notes: '',
			purchaseId: null,
			transactionId: null
		};
		await completeMaintenance(boats[0]!, first!.id, note, { now: today });
		expect(await status(id)).toBe('TODO');
		// Changed in between: the boat already done is not planned again
		await updateAction(director, id, input({ repetition: repetitions.an, description: 'Bâbord' }));
		expect(await lines(id)).toHaveLength(1);
		await completeMaintenance(boats[1]!, second!.id, note, { now: today });
		expect(await status(id)).toBe('DONE');
		const next = await db().teamAction.findFirstOrThrow({ where: { status: 'TODO' } });
		expect((await lines(next.id)).map((line) => [line.equipmentId, line.date])).toEqual([
			[boats[0], '2028-05-10'],
			[boats[1], '2028-05-10']
		]);
		await cancelAction(director, next.id, { reason: 'Hors saison', skip: true }, today);
		const after = await db().teamAction.findFirstOrThrow({ where: { status: 'TODO' } });
		expect((await lines(after.id)).map((line) => line.date)).toEqual(['2029-05-10', '2029-05-10']);
		expect(await lines(null)).toEqual([]);
	});

	it('takes the equipment which joined the park at the next repetition', async () => {
		const category = await db().equipmentCategory.create({ data: { name: 'Voile légère' } });
		const fleet = await db().fleet.create({ data: { name: 'École', categoryId: category.id } });
		const place = { fleetId: fleet.id, categoryId: category.id };
		await db().equipment.updateMany({ where: { id: { in: boats } }, data: place });
		const covered = input({
			title: 'Gréement',
			repetition: repetitions.an,
			equipmentIds: [...boats],
			groupKeys: [`f${fleet.id}`, 'f9999']
		});
		const { id, equipmentGroups } = await createAction(director, covered);
		expect(equipmentGroups).toBe(`f${fleet.id}`);
		const late = await db().equipment.create({
			data: { reference: 'NEUF-1', name: 'Bateau neuf', ...place }
		});
		await finishAction(director, id, done, today);
		const next = await db().teamAction.findFirstOrThrow({
			where: { title: 'Gréement', status: 'TODO' }
		});
		expect(next.equipmentGroups).toBe(`f${fleet.id}`);
		expect((await lines(next.id)).map((line) => line.equipmentId).sort((a, b) => a - b)).toEqual(
			[...boats, late.id].sort((a, b) => a - b)
		);
		// One unticked: the park is not followed as a whole any more
		await updateAction(director, next.id, covered);
		expect(
			(await db().teamAction.findUniqueOrThrow({ where: { id: next.id } })).equipmentGroups
		).toBe('');
		await db().teamAction.deleteMany();
		await db().equipment.delete({ where: { id: late.id } });
		await db().equipmentEvent.deleteMany();
		await db().equipment.updateMany({
			where: { id: { in: boats } },
			data: { fleetId: null, categoryId: null }
		});
	});

	it('forgets the equipment which left', async () => {
		const { id } = await createAction(
			director,
			input({ title: 'Sangles', repetition: repetitions.an })
		);
		const planned = await lines(id);
		await db().equipment.update({ where: { id: boats[1]! }, data: { state: 'DISPOSED' } });
		const note = {
			date: '2027-04-05',
			costCents: null,
			notes: '',
			purchaseId: null,
			transactionId: null
		};
		await completeMaintenance(boats[0]!, planned[0]!.id, note, { now: today });
		expect(await status(id)).toBe('DONE');
		const next = await db().teamAction.findFirstOrThrow({
			where: { status: 'TODO', title: 'Sangles' }
		});
		expect((await lines(next.id)).map((line) => line.equipmentId)).toEqual([boats[0]]);
		await db().equipment.update({ where: { id: boats[1]! }, data: { state: 'IN_SERVICE' } });
	});

	it('is planned again when the action is opened again, whatever was noted since', async () => {
		const { id } = await createAction(director, input({ title: 'Peinture' }), null, today);
		await finishAction(director, id, done, today);
		const [first] = await lines(id, false);
		await db().equipmentEvent.update({ where: { id: first!.id }, data: { costCents: 5000 } });
		await reopenAction(director, id);
		expect(await lines(id)).toHaveLength(2);
		expect(await lines(id, false)).toHaveLength(1);

		await finishAction(director, id, done, today);
		await reopenAction(director, id);
		expect(await lines(id)).toHaveLength(2);

		// Done while the action was called off: it is no longer its business
		await cancelAction(director, id, { reason: 'Report', skip: false }, today);
		const [line] = await lines(id);
		await completeMaintenance(
			boats[0]!,
			line!.id,
			{ date: today, notes: '', costCents: null, purchaseId: null, transactionId: null },
			{ now: today }
		);
		await reopenAction(director, id);
		expect((await lines(id)).map((one) => one.equipmentId)).toEqual([boats[1]]);
	});

	it('takes back the same maintenance when equipment is unticked then ticked again', async () => {
		const about = input({ title: 'Accastillage' });
		const { id } = await createAction(director, about, null, today);
		const before = await lines(id);
		await updateAction(director, id, { ...about, equipmentIds: [boats[0]!] }, today);
		await updateAction(director, id, about, today);
		expect(await lines(id)).toEqual(before);
		await cancelAction(director, id, { reason: 'Essai', skip: false }, today);
	});

	it('leaves to nobody the maintenance of equipment gone when the action ends', async () => {
		const { id } = await createAction(director, input({ title: 'Gréement' }), null, today);
		await db().equipment.update({ where: { id: boats[1]! }, data: { state: 'DISPOSED' } });
		await finishAction(director, id, done, today);
		await db().equipment.update({ where: { id: boats[1]! }, data: { state: 'IN_SERVICE' } });
		expect(await lines(id)).toEqual([]);
		expect((await lines(null)).filter((one) => one.label === 'Gréement')).toHaveLength(1);
	});

	it('follows an event put off, and is chosen only with an access to the equipment', async () => {
		const member = await db().teamMember.findFirstOrThrow({ where: { name: 'Robin' } });
		const event = { name: 'Stage', startDate: '2027-05-22', endDate: '', responsibleId: member.id };
		const { id: eventId } = await createEvent(director, event, null);
		const one = [boats[0]!];
		const { id } = await createAction(director, input({ eventId, equipmentIds: one }));
		await updateEvent(
			director,
			eventId,
			{ ...event, startDate: '2027-05-29' },
			{
				shift: true,
				redoIds: []
			}
		);
		expect((await lines(id))[0]!.date).toBe('2027-05-17');
		await expect(createAction(yanis, input())).rejects.toThrow('matériel');
		const next = await createEvent(director, { ...event, startDate: '2028-05-20' }, { eventId });
		const copy = await db().teamAction.findFirstOrThrow({ where: { eventId: next.id } });
		expect(await lines(copy.id)).toMatchObject([{ equipmentId: boats[0], date: '2028-05-08' }]);
	});
});
