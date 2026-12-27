import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isLate, riskOf } from '#lib/domain/actions';
import { serializeAccess } from '#lib/domain/permissions';
import { db } from '#lib/server/db';
import {
	daysOfMembers,
	followHours,
	freeReserved,
	loadUntil,
	moveSlot,
	placeAction,
	postponeAction,
	removeSlot,
	reserveTime
} from '#lib/server/services/planning';
import { actionCounters, assignActions, finishAction } from '#lib/server/services/actions';
import { setDisabledModules } from '#lib/server/organization';
import { addMember, listMembers, type Reader } from '#lib/server/services/team';
import { isRelay, loadBoard } from '#lib/server/services/team-board';
import { freshDatabase } from './setup';

const today = '2027-04-06';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let director: Reader;
let yanis: Reader;
let ids: Record<'yanis' | 'noa', number>;

const user = async (name: string, level: string): Promise<Reader> => {
	const access = serializeAccess({ actions: level });
	const row = await db().user.create({ data: { name, email: `${name}@example.org`, access } });
	return { id: row.id, name, access };
};
const make = (data: object = {}) =>
	db().teamAction.create({
		data: { title: 'Baliser', nature: 'ORGANISATION', estimatedMinutes: 600, ...data }
	});
const get = (id: number) =>
	db().teamAction.findUniqueOrThrow({
		where: { id },
		include: { slots: { orderBy: { date: 'asc' }, select: { date: true, minutes: true } } }
	});

beforeAll(async () => {
	context = await freshDatabase();
	await db().organization.update({ where: { id: 1 }, data: { disabledModules: '' } });
	director = await user('Robin', 'write');
	yanis = await user('Yanis', 'limited');
	const employee = await db().employee.create({ data: { name: 'Yanis', userId: yanis.id } });
	const plan = (date: string, plannedMinutes: number, absence = '') =>
		db().workDay.create({ data: { employeeId: employee.id, date, plannedMinutes, absence } });
	await plan('2027-04-07', 420);
	await plan('2027-04-08', 300);
	await plan('2027-04-09', 420, 'LEAVE');
	const noa = await addMember({
		name: 'Noa',
		email: '',
		personId: null,
		hidden: false,
		summary: false
	});
	const member = (await listMembers()).find((one) => one.name === 'Yanis')!;
	ids = { yanis: member.id, noa: noa.id };
});
afterAll(() => context.dispose());

describe('placing work in the days', () => {
	it('gives the action, its due date, and what is free that day', async () => {
		const { id } = await make();
		expect(await placeAction(director, id, ids.yanis, '2027-04-07', today)).toBe(
			'confiée à Yanis, 7 h placées le mercredi 7 avril, qui devient l’échéance, reste 3 h'
		);
		expect(await get(id)).toMatchObject({
			responsibleId: ids.yanis,
			dueDate: '2027-04-07',
			dueFollows: true
		});
		expect(await placeAction(yanis, id, ids.yanis, '2027-04-08', today)).toBe(
			'3 h placées le jeudi 8 avril'
		);
		expect((await get(id)).dueDate).toBe('2027-04-08');
		await expect(placeAction(yanis, id, ids.yanis, '2027-04-08', today)).rejects.toThrow(
			'déjà placé'
		);

		expect(await moveSlot(yanis, id, '2027-04-08', '2027-04-07', today)).toContain('au-delà');
		expect(await get(id)).toMatchObject({
			dueDate: '2027-04-07',
			slots: [{ date: '2027-04-07', minutes: 600 }]
		});
		await removeSlot(yanis, id, '2027-04-07', today);
		expect(await get(id)).toMatchObject({ dueDate: '', dueFollows: false, slots: [] });
		await db().teamAction.delete({ where: { id } });
	});

	it('leaves a due date chosen by someone, and says when the work comes after it', async () => {
		const { id } = await make({ dueDate: '2027-04-07', responsibleId: ids.yanis });
		expect(await placeAction(director, id, ids.yanis, '2027-04-08', today)).toContain(
			'après l’échéance'
		);
		expect((await get(id)).dueDate).toBe('2027-04-07');
		await db().teamAction.delete({ where: { id } });
	});

	it('keeps the due date of a sub-action within that of its main action', async () => {
		const parent = await make({ dueDate: '2027-04-07' });
		const { id } = await make({ parentId: parent.id });
		expect(await placeAction(director, id, ids.yanis, '2027-04-08', today)).toContain(
			'après l’échéance'
		);
		expect(await get(id)).toMatchObject({ dueDate: '2027-04-07', dueFollows: true });
		await db().teamAction.delete({ where: { id } });
		await db().teamAction.delete({ where: { id: parent.id } });
	});

	it('places the time only once when asked twice at the same moment', async () => {
		const { id } = await make({ responsibleId: ids.yanis, estimatedMinutes: 120 });
		const twice = [1, 2].map(() => placeAction(yanis, id, ids.yanis, '2027-04-07', today));
		await Promise.allSettled(twice);
		expect((await get(id)).slots).toEqual([{ date: '2027-04-07', minutes: 120 }]);
		await db().teamAction.delete({ where: { id } });
	});

	it('refuses past days, days without hours, and the days of others', async () => {
		const { id } = await make();
		const put = (who: Reader, member: number, date: string) =>
			placeAction(who, id, member, date, today);
		await expect(put(director, ids.yanis, '2027-04-05')).rejects.toThrow('à venir');
		await expect(put(director, ids.yanis, '2027-04-09')).rejects.toThrow('absent');
		await expect(put(director, ids.yanis, '2027-04-10')).rejects.toThrow('pas d’heures');
		await expect(put(yanis, ids.noa, '2027-04-07')).rejects.toThrow('pour cette personne');
		// A volunteer has no contract, so no limit
		expect(await put(director, ids.noa, '2027-04-10')).toContain('10 h placées');
		await expect(put(director, ids.yanis, '2027-04-07')).rejects.toThrow('autre responsable');
		await expect(moveSlot(yanis, id, '2027-04-10', '2027-04-11', today)).rejects.toThrow();
	});

	it('keeps time for courses on the days with hours, without touching them', async () => {
		const input = {
			memberId: ids.yanis,
			label: 'Cours',
			from: '2027-04-06',
			to: '2027-04-12',
			minutes: 360
		};
		expect(await reserveTime(yanis, input, today)).toBe(2);
		expect(await reserveTime(yanis, input, today)).toBe(2);
		const board = await loadBoard(director, today);
		const days = (
			await daysOfMembers(board, [board.members.get(ids.yanis)!], '2027-04-07', '2027-04-08')
		).get(ids.yanis)!;
		expect(days).toMatchObject([
			{ planned: 420, reserved: 360, placed: 0 },
			{ planned: 300, reserved: 300, placed: 0 }
		]);
		const { id } = await make();
		expect(await placeAction(director, id, ids.yanis, '2027-04-07', today)).toContain(
			'1 h placées'
		);
		await expect(reserveTime(yanis, { ...input, memberId: ids.noa }, today)).rejects.toThrow(
			'liste'
		);
		await expect(reserveTime(yanis, { ...input, to: '2027-08-01' }, today)).rejects.toThrow('60');
		await expect(reserveTime(yanis, { ...input, from: '2027-04-10' }, today)).rejects.toThrow(
			'Aucune heure'
		);
		await freeReserved(yanis, days[0]!.blocks[0]!.id);
		expect(await db().reservedTime.count()).toBe(1);
	});

	it('says when the work given does not fit, and when it lies on a day without hours', async () => {
		const { id } = await make({
			dueDate: '2027-04-08',
			responsibleId: ids.yanis,
			estimatedMinutes: 2000
		});
		const board = await loadBoard(director, today);
		const load = await loadUntil(board, board.members.get(ids.yanis)!, '2027-04-08');
		expect(load!.left).toBeGreaterThan(load!.free);
		expect(await loadUntil(board, board.members.get(ids.noa)!, '2027-04-08')).toBeNull();
		await db().teamAction.update({ where: { id }, data: { estimatedMinutes: 60 } });
		await placeAction(director, id, ids.yanis, '2027-04-07', today);
		const day = {
			employeeId_date: { employeeId: board.members.get(ids.yanis)!.employeeId!, date: '2027-04-07' }
		};
		await db().workDay.update({ where: day, data: { absence: 'SICK' } });
		const after = await loadBoard(director, today);
		expect(riskOf(after.actions.get(id)!, after.around)).toContain('à replacer');
		const colleague = await loadBoard(await user('Lea', 'limited'), today);
		expect(riskOf(colleague.actions.get(id)!, colleague.around)).toBe(
			'à vérifier avec son responsable'
		);
		// Nor does the lead of the event, who follows it for an employee without an account
		await db().user.update({ where: { id: yanis.id }, data: { active: false } });
		const lead = await user('Max', 'limited');
		const leads = [...(await loadBoard(lead, today)).members.values()].find(
			(one) => one.userId === lead.id
		)!;
		const event = await db().teamEvent.create({
			data: { name: 'Régate', startDate: '2027-05-01', responsibleId: leads.id }
		});
		await db().teamAction.update({ where: { id }, data: { eventId: event.id } });
		const relay = await loadBoard(lead, today);
		expect(isRelay(relay, relay.actions.get(id)!)).toBe(true);
		expect(riskOf(relay.actions.get(id)!, relay.around)).toBe('à vérifier avec son responsable');
		await db().user.update({ where: { id: yanis.id }, data: { active: true } });
		await db().workDay.update({ where: day, data: { absence: '' } });
	});

	it('puts off started work: it stays late and only the time left takes room', async () => {
		const { id } = await make({
			title: 'Ranger le hangar',
			responsibleId: ids.yanis,
			dueDate: '2027-04-30',
			estimatedMinutes: 180,
			slots: { create: { date: '2027-04-05', minutes: 180 } }
		});
		const from = '2027-04-05';
		const to = '2027-04-08';
		const off = { from, to, started: true, remainingMinutes: 60 };
		await expect(
			postponeAction(yanis, id, { ...off, remainingMinutes: null }, today)
		).rejects.toThrow('combien de temps');
		await expect(postponeAction(yanis, id, { ...off, remainingMinutes: 0 }, today)).rejects.toThrow(
			'C’est fait'
		);
		await expect(postponeAction(yanis, id, { ...off, to: '2027-04-09' }, today)).rejects.toThrow(
			'absent'
		);
		await expect(postponeAction(yanis, id, { ...off, to: from }, today)).rejects.toThrow('à venir');
		await expect(postponeAction(await user('Zoe', 'limited'), id, off, today)).rejects.toThrow(
			'quelqu’un d’autre'
		);
		expect(await postponeAction(yanis, id, off, today)).toContain('reste notée en retard');
		const action = await get(id);
		expect(action).toMatchObject({
			status: 'DOING',
			dueDate: '2027-04-30',
			lateSince: from,
			estimatedMinutes: 240,
			firstEstimatedMinutes: 180,
			slots: [
				{ date: from, minutes: 180 },
				{ date: to, minutes: 60 }
			]
		});
		expect(isLate(action, today)).toBe(true);
		expect((await actionCounters(yanis, today))['/actions']).toBeGreaterThan(0);

		// Colleagues read the follow-up: it tells neither the days nor the time left
		const notes = await db().teamActionNote.findMany({ where: { actionId: id } });
		expect(notes.map((one) => one.text)).toEqual(['Reportée, déjà commencée']);

		// It stays late whatever the person answers next
		const no = { from: '', to: '2027-05-02', started: false, remainingMinutes: null };
		await expect(postponeAction(yanis, id, no, today)).rejects.toThrow('combien de temps');

		// The direction corrects a mistake: it was not started after all
		await postponeAction(
			director,
			id,
			{ from: '', to: '2027-05-02', started: false, remainingMinutes: null },
			today
		);
		expect(await get(id)).toMatchObject({
			status: 'TODO',
			lateSince: '',
			dueDate: '2027-05-02',
			dueMoves: 1,
			estimatedMinutes: 180,
			firstEstimatedMinutes: 0,
			slots: [{ date: to, minutes: 60 }]
		});
		await db().teamAction.delete({ where: { id } });
	});

	it('puts off the due date alone, within the one of the main action', async () => {
		const parent = await make({ responsibleId: ids.yanis, dueDate: '2027-04-20' });
		const { id } = await make({
			responsibleId: ids.yanis,
			dueDate: '2027-04-10',
			parentId: parent.id,
			estimatedMinutes: 120
		});
		const off = { from: '', to: '2027-04-15', started: true, remainingMinutes: 300 };
		await expect(postponeAction(yanis, id, { ...off, to: '2027-04-21' }, today)).rejects.toThrow(
			'principale'
		);
		await expect(postponeAction(yanis, id, { ...off, to: '2027-04-10' }, today)).rejects.toThrow(
			'après l’échéance'
		);
		expect(await postponeAction(yanis, id, off, today)).toBe(
			'échéance reportée au jeudi 15 avril, reste 5 h à placer, l’action reste notée en retard'
		);
		expect(await get(id)).toMatchObject({ lateSince: '2027-04-10', dueMoves: 1 });
		await db().teamAction.deleteMany({ where: { id: { in: [id, parent.id] } } });
	});

	it('hands over only the time left, and forgets a date saved by mistake', async () => {
		const { id } = await make({
			responsibleId: ids.yanis,
			dueDate: '2027-04-30',
			estimatedMinutes: 180,
			slots: { create: { date: '2027-04-05', minutes: 180 } }
		});
		const off = { from: '2027-04-05', to: '2027-04-08', started: true, remainingMinutes: 60 };
		await postponeAction(yanis, id, off, today);
		await assignActions(director, [id], ids.noa, today);
		expect(await get(id)).toMatchObject({
			responsibleId: ids.noa,
			estimatedMinutes: 60,
			firstEstimatedMinutes: 180,
			slots: []
		});
		await db().teamAction.delete({ where: { id } });
	});

	it('takes the due date along, or gives the days back, when nothing was started', async () => {
		const past = { slots: { create: { date: '2027-04-05', minutes: 60 } } };
		const make60 = (data: object) =>
			make({ responsibleId: ids.yanis, dueDate: '2027-04-05', estimatedMinutes: 60, ...data });
		const no = { to: '2027-04-08', started: false, remainingMinutes: null };
		const work = await make60({ ...past, repeatDays: 7 });
		expect(
			await postponeAction(yanis, work.id, { ...no, from: '2027-04-05', moveDue: true }, today)
		).toContain('l’échéance aussi');
		expect(await get(work.id)).toMatchObject({
			dueDate: '2027-04-08',
			rhythmDate: '2027-04-05',
			lateSince: '',
			slots: [{ date: '2027-04-08', minutes: 60 }]
		});
		const due = await make60(past);
		expect(await postponeAction(yanis, due.id, { ...no, from: '' }, today)).toBe(
			'échéance reportée au jeudi 8 avril, reste 1 h à placer'
		);
		expect((await get(due.id)).slots).toEqual([]);
	});

	it('makes a daily action wait for the return of someone on leave', async () => {
		await db().teamAction.deleteMany({});
		const { id } = await make({
			title: 'Relever le courrier',
			responsibleId: ids.yanis,
			dueDate: '2027-04-07',
			estimatedMinutes: 30,
			repeatDays: 1,
			slots: { create: { date: '2027-04-07', minutes: 30 } }
		});
		const { employeeId } = (await listMembers()).find((one) => one.id === ids.yanis)!;
		const where = { employeeId_date: { employeeId: employeeId!, date: '2027-04-07' } };
		await db().workDay.update({ where, data: { absence: 'LEAVE' } });
		expect(await followHours(employeeId!, today)).toBe(1);
		expect(await get(id)).toMatchObject({
			dueDate: '2027-04-08',
			slots: [{ date: '2027-04-08', minutes: 30 }]
		});
		// The leave is called off
		await db().workDay.update({ where, data: { absence: '' } });
		expect(await followHours(employeeId!, today)).toBe(1);
		expect(await get(id)).toMatchObject({ dueDate: '2027-04-07', rhythmDate: '' });
		expect(await followHours(employeeId!, today)).toBe(0);
	});

	it('brings a daily action back in the days with hours, already placed', async () => {
		await db().teamAction.deleteMany({});
		const { id } = await make({
			title: 'Relever le courrier',
			responsibleId: ids.yanis,
			dueDate: '2027-04-07',
			estimatedMinutes: 40,
			firstEstimatedMinutes: 30,
			repeatDays: 1,
			slots: { create: { date: '2027-04-07', minutes: 30 } }
		});
		const board = await loadBoard(director, today);
		const member = board.members.get(ids.yanis)!;
		const days = (await daysOfMembers(board, [member], '2027-04-07', '2027-04-09')).get(member.id)!;
		expect(days.map((one) => one.coming.length)).toEqual([0, 1, 0]);
		expect(days[1]!.reserved).toBeGreaterThanOrEqual(30);
		const done = { doneDate: '2027-04-07', spentMinutes: null, comment: '' };
		expect(await finishAction(yanis, id, done, '2027-04-07')).toEqual({ nextDate: '2027-04-08' });
		const next = await db().teamAction.findFirstOrThrow({
			where: { id: { not: id } },
			include: { slots: true }
		});
		expect(next).toMatchObject({ estimatedMinutes: 30, repeatDays: 1, lateSince: '' });
		expect(next.slots).toMatchObject([{ date: '2027-04-08', minutes: 30 }]);
	});

	it('knows no limit when the working time is not used', async () => {
		await setDisabledModules(['temps']);
		const board = await loadBoard(director, today);
		const member = board.members.get(ids.yanis)!;
		const days = (await daysOfMembers(board, [member], '2027-04-07', '2027-04-07')).get(member.id)!;
		expect(days[0]!.planned).toBeNull();
	});
});
