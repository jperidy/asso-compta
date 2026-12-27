import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { riskOf } from '#lib/domain/actions';
import { serializeAccess } from '#lib/domain/permissions';
import { db } from '#lib/server/db';
import {
	daysOfMembers,
	freeReserved,
	loadUntil,
	moveSlot,
	placeAction,
	removeSlot,
	reserveTime
} from '#lib/server/services/planning';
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

	it('knows no limit when the working time is not used', async () => {
		await setDisabledModules(['temps']);
		const board = await loadBoard(director, today);
		const member = board.members.get(ids.yanis)!;
		const days = (await daysOfMembers(board, [member], '2027-04-07', '2027-04-07')).get(member.id)!;
		expect(days[0]!.planned).toBeNull();
	});
});
