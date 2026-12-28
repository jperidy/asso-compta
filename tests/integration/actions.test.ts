import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { repetitions } from '#lib/domain/repetition';
import { serializeAccess } from '#lib/domain/permissions';
import { runAs } from '#lib/server/actor';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import {
	actionCounters,
	addNote,
	assignActions,
	cancelAction,
	confirmProposal,
	createAction,
	finishAction,
	notesOf,
	reopenAction,
	startAction,
	takeAction,
	updateAction,
	waitAction,
	type ActionInput
} from '#lib/server/services/actions';
import { countersFor } from '#lib/server/services/counters';
import {
	addMember,
	linkAccount,
	listMembers,
	updateMember,
	type Reader
} from '#lib/server/services/team';
import {
	canEdit,
	loadBoard,
	relayOf,
	seesTime,
	viewAction,
	freedBy,
	waitingFor
} from '#lib/server/services/team-board';
import { createEmployee, saveDays, updateEmployee } from '#lib/server/services/worktime';
import { listPeople, peoplePath } from '#lib/server/services/people';
import { setDisabledModules } from '#lib/server/organization';
import { freshDatabase } from './setup';

const today = '2027-04-06';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let director: Reader;
let camille: Reader;
let yanis: Reader;
let board: Reader;
let ids: { director: number; camille: number; yanis: number; noa: number };

const user = async (name: string, access: string): Promise<Reader> => {
	const created = await db().user.create({
		data: { email: `${name.toLowerCase()}@example.org`, name, access }
	});
	return { id: created.id, name, access };
};

const contract = {
	kind: 'CDI',
	convention: 'SPORT',
	startDate: '2025-01-01',
	endDate: '',
	weeklyMinutes: 2100,
	annualMinutes: null,
	modulated: true,
	leaveDays: 25,
	leaveStartMonth: 6,
	workDays: 5
};

const input = (changes: Partial<ActionInput> = {}): ActionInput => ({
	title: 'Vérifier les gilets',
	description: '',
	nature: 'MAINTENANCE',
	personId: null,
	dueDate: '2027-04-20',
	estimatedMinutes: 120,
	watcherIds: [],
	eventId: null,
	role: 'useful',
	repetition: repetitions.non,
	afterIds: [],
	...changes
});

const get = (id: number) => db().teamAction.findUniqueOrThrow({ where: { id } });

beforeAll(async () => {
	context = await freshDatabase();
	await setDisabledModules([]);
	const access = serializeAccess({ actions: 'limited', equipe: 'limited' });
	director = await user('Robin', serializeAccess({ actions: 'write', equipe: 'write' }));
	camille = await user('Camille', access);
	yanis = await user('Yanis', access);
	board = await user('Sacha', serializeAccess({ actions: 'read' }));
	await createEmployee({ name: 'Camille Dorvel', userId: camille.id, active: true }, contract);
	await addMember({
		name: 'Noa Farigol',
		email: 'noa@example.org',
		personId: null,
		hidden: false,
		summary: true
	});
	const members = await listMembers();
	const find = (name: string) => members.find((member) => member.name.startsWith(name))!.id;
	ids = {
		director: find('Robin'),
		camille: find('Camille'),
		yanis: find('Yanis'),
		noa: find('Noa')
	};
});

afterAll(() => context.dispose());

beforeEach(async () => {
	await db().teamAction.updateMany({ data: { parentId: null } });
	await db().teamAction.deleteMany();
	await db().teamEvent.deleteMany();
});

describe('the people of the team', () => {
	it('puts contracts and volunteers on one page, for whoever manages both', async () => {
		await createAction(director, input({ personId: ids.noa }), null, today);
		const { rows, volunteers } = await listPeople(director, today);
		expect(volunteers).toBe(true);
		const of = (name: string) => rows.filter((row) => row.name === name);
		expect(of('Camille Dorvel')).toHaveLength(1);
		expect(of('Camille Dorvel')[0]!.contract?.kind).toBe('CDI');
		expect(of('Noa Farigol')).toMatchObject([
			{ situation: 'Bénévole, sans compte', actions: 1, leaveLeft: null }
		]);
		expect(await peoplePath(director)).toBe('/temps/personnes');
		// Without the contracts, or without that module, the page of the actions stays
		const steering = { ...director, access: serializeAccess({ actions: 'write' }) };
		expect(await peoplePath(steering)).toBe('/actions/personnes');
		await setDisabledModules(['actions']);
		const alone = await listPeople(director, today);
		expect([alone.volunteers, alone.rows.map((row) => row.name)]).toEqual([
			false,
			['Camille Dorvel']
		]);
		await setDisabledModules(['temps']);
		expect(await peoplePath(director)).toBe('/actions/personnes');
		await setDisabledModules([]);
	});

	it('takes accounts and employees by themselves, once, and not those who only read', async () => {
		const members = await listMembers();
		const names = members.map((member) => member.name);
		expect(names).toEqual(
			['Admin', 'Camille Dorvel', 'Noa Farigol', 'Robin', 'Yanis'].filter((n) => names.includes(n))
		);
		expect(names).not.toContain('Sacha');
		expect(members.find((member) => member.id === ids.camille)).toMatchObject({
			email: 'camille@example.org',
			hasAccount: true,
			director: false,
			available: true
		});
		expect((await listMembers()).length).toBe(members.length);
	});

	it('keeps one person when an employee receives an account afterwards', async () => {
		const employee = await createEmployee(
			{ name: 'Lou Brizalec', userId: null, active: true },
			contract
		);
		const before = (await listMembers()).find((m) => m.employeeId === employee.id)!;
		expect(before.hasAccount).toBe(false);
		const lou = await user('Lou', serializeAccess({ actions: 'limited' }));
		const alone = (await listMembers()).find((m) => m.userId === lou.id)!;
		const action = await createAction(director, input({ personId: alone.id }));
		await updateEmployee(employee.id, { name: 'Lou Brizalec', userId: lou.id, active: true });
		const after = (await listMembers()).filter((m) => m.name.startsWith('Lou'));
		expect(after).toHaveLength(1);
		expect(after[0]).toMatchObject({ id: before.id, userId: lou.id, hasAccount: true });
		expect((await get(action.id)).responsibleId).toBe(before.id);
		await updateEmployee(employee.id, { name: 'Lou Brizalec', userId: null, active: false });
	});

	it('follows an account moved from one employee to another without mixing them up', async () => {
		const account = await user('Alix', serializeAccess({ actions: 'limited' }));
		const make = (name: string, userId: number | null) =>
			createEmployee({ name, userId, active: true }, contract);
		const wrong = await make('Dany Dorvel', account.id);
		const memberOf = async (id: number) =>
			(await listMembers()).find((member) => member.employeeId === id)!;
		const dany = await memberOf(wrong.id);
		const action = await createAction(director, input({ personId: dany.id }));
		await updateEmployee(wrong.id, { name: 'Dany Dorvel', userId: null, active: true });
		expect((await memberOf(wrong.id)).userId).toBeNull();
		const right = await make('Alix Verdugon', account.id);
		expect(await memberOf(right.id)).toMatchObject({ userId: account.id, name: 'Alix Verdugon' });
		expect(await memberOf(wrong.id)).toMatchObject({ id: dany.id, hasAccount: false });
		expect((await get(action.id)).responsibleId).toBe(dany.id);
		// Straight from one to the other
		await db().employee.update({ where: { id: right.id }, data: { userId: null } });
		await updateEmployee(wrong.id, { name: 'Dany Dorvel', userId: account.id, active: true });
		expect(await memberOf(wrong.id)).toMatchObject({ id: dany.id, userId: account.id });
		expect((await memberOf(right.id)).userId).toBeNull();
	});

	it('gathers the volunteer and the account they receive', async () => {
		const volunteer = await addMember({
			name: 'Max Verdugon',
			email: 'max@example.org',
			personId: null,
			hidden: false,
			summary: true
		});
		const watched = await createAction(
			director,
			input({ personId: volunteer.id, watcherIds: [ids.noa] })
		);
		const max = await user('Max', serializeAccess({ actions: 'limited' }));
		const account = (await listMembers()).find((m) => m.userId === max.id)!;
		const other = await createAction(
			director,
			input({ personId: ids.yanis, watcherIds: [account.id, volunteer.id] })
		);
		await linkAccount(director, volunteer.id, max.id);
		const members = (await listMembers()).filter((m) => m.name.startsWith('Max'));
		expect(members).toHaveLength(1);
		expect(members[0]).toMatchObject({ id: volunteer.id, userId: max.id, hasAccount: true });
		const loaded = await loadBoard(max, today);
		expect(loaded.viewer.memberId).toBe(volunteer.id);
		expect(loaded.actions.get(other.id)!.watcherIds).toEqual([volunteer.id]);
		expect(canEdit(loaded, loaded.actions.get(watched.id)!)).toBe(true);
	});

	it('opens the hours of an employee only to whoever manages them', async () => {
		const employee = await db().employee.create({ data: { name: 'Ana Plumevance' } });
		const nosy = await user('Ugo', serializeAccess({ actions: 'write', equipe: 'limited' }));
		const record = (await listMembers()).find((one) => one.employeeId === employee.id)!;
		await expect(linkAccount(nosy, record.id, nosy.id)).rejects.toThrow('Temps de travail');
		expect(await db().employee.findUnique({ where: { id: employee.id } })).toMatchObject({
			userId: null
		});
		// Whoever left with an account and no contract is no longer offered
		await db().user.update({ where: { id: nosy.id }, data: { active: false } });
		const left = (await listMembers()).find((one) => one.userId === nosy.id)!;
		expect(left.available).toBe(false);
		await db().employee.update({ where: { id: employee.id }, data: { active: false } });
	});

	it('no longer offers someone hidden, whose actions stay', async () => {
		const gone = await addMember({
			name: 'Eli Plumevance',
			email: '',
			personId: null,
			hidden: false,
			summary: true
		});
		const action = await createAction(director, input({ personId: gone.id }));
		await updateMember(gone.id, {
			name: 'Eli Plumevance',
			email: '',
			personId: null,
			hidden: true,
			summary: false
		});
		await expect(createAction(director, input({ personId: gone.id }))).rejects.toThrow('liste');
		await updateAction(director, action.id, input({ personId: gone.id, title: 'Autre titre' }));
		expect((await get(action.id)).title).toBe('Autre titre');
	});
});

describe('who may do what', () => {
	it('lets the direction give, and the others only take or create for themselves', async () => {
		const given = await createAction(director, input({ personId: ids.yanis }));
		expect((await get(given.id)).responsibleId).toBe(ids.yanis);
		await expect(createAction(camille, input({ personId: ids.yanis }))).rejects.toThrow(
			'dont vous êtes responsable'
		);
		const own = await createAction(camille, input({ personId: undefined }));
		expect((await get(own.id)).responsibleId).toBe(ids.camille);
		await expect(updateAction(camille, given.id, input())).rejects.toThrow('quelqu’un d’autre');
		await expect(startAction(camille, given.id)).rejects.toThrow('quelqu’un d’autre');
		await expect(assignActions(camille, [given.id], ids.camille)).rejects.toThrow('direction');
		await expect(createAction(board, input())).rejects.toThrow('accès');
		await expect(addNote(board, given.id, 'Bonjour')).rejects.toThrow('accès');
		await addNote(camille, given.id, 'Le carton est dans le local.');
		const free = await createAction(director, input());
		await takeAction(camille, free.id);
		expect((await get(free.id)).responsibleId).toBe(ids.camille);
		await expect(takeAction(yanis, free.id)).rejects.toThrow('responsable');
		const race = await createAction(director, input());
		const both = await Promise.allSettled([
			takeAction(yanis, race.id),
			takeAction(camille, race.id)
		]);
		expect(both.map((one) => one.status).sort()).toEqual(['fulfilled', 'rejected']);
	});

	it('hides the planned work and the time spent from colleagues', async () => {
		const action = await createAction(director, input({ personId: ids.yanis }));
		await db().teamActionSlot.create({ data: { actionId: action.id, date: today, minutes: 60 } });
		const seen = async (reader: Reader) => {
			const loaded = await loadBoard(reader, today);
			return viewAction(loaded, loaded.actions.get(action.id)!);
		};
		expect((await seen(yanis)).slots).toHaveLength(1);
		expect((await seen(director)).minutesLeft).toBe(60);
		expect(await seen(camille)).toMatchObject({
			slots: [],
			minutesLeft: 0,
			spentMinutes: null,
			seesTime: false
		});
	});

	it('lets the lead of an event follow someone without an account, else the direction', async () => {
		const event = await db().teamEvent.create({
			data: { name: 'Fête', startDate: '2027-05-01', responsibleId: ids.camille }
		});
		const inEvent = await createAction(director, input({ personId: ids.noa, eventId: event.id }));
		const alone = await createAction(director, input({ personId: ids.noa }));
		const loaded = await loadBoard(camille, today);
		expect(relayOf(loaded, loaded.actions.get(inEvent.id)!)).toBe(ids.camille);
		expect(relayOf(loaded, loaded.actions.get(alone.id)!)).toBe('direction');
		expect(canEdit(loaded, loaded.actions.get(inEvent.id)!)).toBe(true);
		expect(canEdit(loaded, loaded.actions.get(alone.id)!)).toBe(false);
		expect(seesTime(loaded, loaded.actions.get(alone.id)!)).toBe(false);
		await finishAction(
			camille,
			inEvent.id,
			{ doneDate: today, spentMinutes: null, comment: '' },
			today
		);
	});

	it('lets the lead of an event propose someone, whom the direction confirms', async () => {
		const event = await db().teamEvent.create({
			data: { name: 'Fête', startDate: '2027-05-01', responsibleId: ids.camille }
		});
		const action = await createAction(camille, input({ personId: ids.yanis, eventId: event.id }));
		expect(await get(action.id)).toMatchObject({ responsibleId: null, proposedId: ids.yanis });
		await expect(confirmProposal(camille, action.id)).rejects.toThrow('direction');
		await confirmProposal(director, action.id);
		expect(await get(action.id)).toMatchObject({ responsibleId: ids.yanis, proposedId: null });
		await expect(
			createAction(camille, input({ eventId: event.id, role: 'required' }))
		).rejects.toThrow('indispensable');
		const vital = await createAction(
			director,
			input({ personId: ids.yanis, eventId: event.id, role: 'required' })
		);
		await expect(updateAction(yanis, vital.id, input({ eventId: event.id }))).rejects.toThrow(
			'indispensable'
		);
		await expect(updateAction(yanis, vital.id, input({ role: 'required' }))).rejects.toThrow(
			'indispensable'
		);
		// A form that showed the name without a choice: the action is theirs
		const own = await createAction(camille, input({ personId: undefined, eventId: event.id }));
		expect((await get(own.id)).responsibleId).toBe(ids.camille);
	});
});

describe('what the next summary tells', () => {
	it('names the first person it was taken from, and nobody who chose it alone', async () => {
		const members = await listMembers();
		const [a, b, c] = members.filter((one) => one.available).map((one) => one.id);
		const row = await db().teamAction.create({
			data: { title: 'Relais', estimatedMinutes: 60, responsibleId: a }
		});
		const read = () => db().teamAction.findUniqueOrThrow({ where: { id: row.id } });
		const own = (await loadBoard(director, today)).viewer.memberId;
		for (const next of [b, c]) await assignActions(director, [row.id], next!, today);
		const { formerId, assignedOn } = await read();
		expect(formerId).toBe(a === own ? (b === own ? null : b) : a);
		expect(assignedOn).toBe(c === own ? '' : today);
		await db().teamAction.delete({ where: { id: row.id } });
	});
});

describe('the life of an action', () => {
	it('starts, waits with a reason, is done and reopened, each step written down', async () => {
		const { id } = await runAs(yanis, () => createAction(yanis, input()));
		await startAction(yanis, id);
		await expect(
			waitAction(yanis, id, { reason: '', remindDate: '2027-04-09' }, today)
		).rejects.toThrow('attend');
		await expect(
			waitAction(yanis, id, { reason: 'Pièce', remindDate: '2027-04-01' }, today)
		).rejects.toThrow('relance');
		await waitAction(yanis, id, { reason: 'Pièce commandée', remindDate: '2027-04-09' }, today);
		const done = { doneDate: today, spentMinutes: 90, comment: 'Deux à remplacer' };
		await expect(
			finishAction(yanis, id, { ...done, doneDate: '2027-04-07' }, today)
		).rejects.toThrow('réalisation');
		await finishAction(yanis, id, done, today);
		expect(await get(id)).toMatchObject({ status: 'DONE', spentMinutes: 90, waitReason: '' });
		await expect(finishAction(yanis, id, done, today)).rejects.toThrow('déjà terminée');
		await expect(startAction(yanis, id)).rejects.toThrow('déjà terminée');
		await expect(updateAction(yanis, id, input())).rejects.toThrow('Rouvrez');
		await reopenAction(yanis, id);
		expect(await get(id)).toMatchObject({ status: 'TODO', doneDate: '', spentMinutes: null });
		const notes = await notesOf(id);
		expect(notes.map((entry) => entry.text)).toEqual([
			'Rouverte',
			'Faite : Deux à remplacer',
			'En attente : Pièce commandée, relance le 9 avr.',
			'Statut : en cours',
			'Action créée'
		]);
		expect(notes.at(-1)!.authorName).toBe('Yanis');
	});

	it('creates the next one of a repeated action only once', async () => {
		const { id } = await createAction(
			director,
			input({ personId: ids.yanis, repetition: repetitions.an, watcherIds: [ids.camille] })
		);
		const done = { doneDate: today, spentMinutes: null, comment: '' };
		expect(await finishAction(yanis, id, done, today)).toEqual({ nextDate: '2028-04-20' });
		await reopenAction(yanis, id);
		expect(await finishAction(yanis, id, done, today)).toEqual({ nextDate: '' });
		const all = [...(await loadBoard(director, today)).actions.values()];
		expect(all).toHaveLength(2);
		expect(all.find((action) => action.id !== id)).toMatchObject({
			status: 'TODO',
			dueDate: '2028-04-20',
			responsibleId: ids.yanis,
			watcherIds: [ids.camille],
			repeatMonths: 12
		});
	});

	it('skips one repetition or stops it', async () => {
		const skipped = await createAction(director, input({ repetition: repetitions.mois }));
		const stopped = await createAction(director, input({ repetition: repetitions.mois }));
		await expect(
			cancelAction(director, skipped.id, { reason: ' ', skip: true }, today)
		).rejects.toThrow('pourquoi');
		expect(
			(await cancelAction(director, skipped.id, { reason: 'Trop de vent', skip: true }, today))
				.nextDate
		).toBe('2027-05-20');
		expect(
			(await cancelAction(director, stopped.id, { reason: 'Inutile', skip: false }, today)).nextDate
		).toBe('');
		expect((await get(stopped.id)).cancelReason).toBe('Inutile');
	});

	it('finishes the sub-actions first, and keeps their dates within', async () => {
		const parent = await createAction(director, input({ personId: ids.yanis }));
		await expect(createAction(yanis, input({ dueDate: '2027-04-21' }), parent.id)).rejects.toThrow(
			'dépasse'
		);
		const child = await createAction(yanis, input({ dueDate: '2027-04-18' }), parent.id);
		await expect(createAction(yanis, input(), child.id)).rejects.toThrow('sous-action');
		const done = { doneDate: today, spentMinutes: null, comment: '' };
		await expect(finishAction(yanis, parent.id, done, today)).rejects.toThrow('sous-actions');
		await expect(updateAction(yanis, parent.id, input({ dueDate: '2027-04-10' }))).rejects.toThrow(
			'avancez-la'
		);
		await cancelAction(yanis, parent.id, { reason: 'Reporté', skip: false }, today);
		expect((await get(child.id)).status).toBe('CANCELLED');
		await expect(reopenAction(yanis, child.id)).rejects.toThrow('principale');
	});

	it('waits for several actions, the finished ones leaving the way free', async () => {
		const first = await createAction(director, input({ title: 'Première' }));
		const second = await createAction(director, input({ title: 'Seconde' }));
		const last = await createAction(
			director,
			input({ title: 'Suite', afterIds: [first.id, second.id, second.id] })
		);
		const blockers = async () => {
			const loaded = await loadBoard(director, today);
			return viewAction(loaded, loaded.actions.get(last.id)!).blockers.map((one) => one.title);
		};
		expect((await blockers()).sort()).toEqual(['Première', 'Seconde']);
		await finishAction(
			director,
			first.id,
			{ doneDate: today, spentMinutes: null, comment: '' },
			today
		);
		expect(await blockers()).toEqual(['Seconde']);
		// The finished one can stay, but cannot be chosen any more
		await updateAction(director, last.id, input({ title: 'Suite', afterIds: [first.id] }));
		expect(await blockers()).toEqual([]);
		await expect(createAction(director, input({ afterIds: [first.id] }))).rejects.toThrow(
			'déjà terminée'
		);
		await expect(createAction(director, input({ afterIds: [987654] }))).rejects.toThrow(
			'dans la liste'
		);
	});

	it('comes back on the last Tuesday of the month, until the day it ends', async () => {
		const lastTuesday = {
			...repetitions.mois,
			repeatRank: -1,
			repeatWeekdays: '2',
			repeatUntil: '2027-05-31'
		};
		const done = { doneDate: today, spentMinutes: null, comment: '' };
		await expect(
			createAction(director, input({ repetition: { ...lastTuesday, repeatUntil: '2027-04-01' } }))
		).rejects.toThrow('avant l’échéance');
		const { id } = await createAction(
			director,
			input({ dueDate: '', repetition: lastTuesday }),
			null,
			today
		);
		expect((await get(id)).dueDate).toBe('2027-04-27');
		// Moved once by hand: the rhythm stays
		await updateAction(
			director,
			id,
			input({ dueDate: '2027-04-22', repetition: lastTuesday }),
			today
		);
		expect(await finishAction(director, id, done, today)).toEqual({ nextDate: '2027-05-25' });
		const next = await db().teamAction.findFirstOrThrow({ where: { dueDate: '2027-05-25' } });
		expect(next).toMatchObject({ repeatRank: -1, repeatWeekdays: '2', repeatUntil: '2027-05-31' });
		expect(await finishAction(director, next.id, done, today)).toEqual({ nextDate: '' });
	});

	it('brings back the steps and what a repeated action waits for', async () => {
		const done = { doneDate: today, spentMinutes: null, comment: '' };
		const monthly = { repetition: repetitions.mois, dueDate: '2027-04-20' };
		const order = await createAction(director, input({ ...monthly, title: 'Commande du mois' }));
		const main = await createAction(
			director,
			input({ ...monthly, title: 'Inventaire du mois', afterIds: [order.id] })
		);
		const step = (title: string, dueDate: string, afterIds: number[] = []) =>
			createAction(director, input({ title, dueDate, afterIds }), main.id);
		const count = await step('Compter', '2027-04-15');
		const write = await step('Saisir', '2027-04-18', [count.id]);
		const dropped = await step('Étape inutile', '2027-04-18');
		await db().teamAction.update({
			where: { id: main.id },
			data: { dueDate: '2027-04-28', rhythmDate: '2027-04-20' }
		});
		await cancelAction(director, dropped.id, { reason: 'Inutile', skip: false }, today);
		for (const { id } of [order, count, write, main]) {
			await finishAction(director, id, done, today);
		}
		const loaded = await loadBoard(director, today);
		const open = (title: string) =>
			[...loaded.actions.values()].filter((one) => one.title === title && one.status === 'TODO');
		const [next] = open('Inventaire du mois');
		expect(next).toMatchObject({
			dueDate: '2027-05-20',
			afterIds: [open('Commande du mois')[0]!.id]
		});
		expect(open('Compter')).toMatchObject([{ parentId: next!.id, dueDate: '2027-05-15' }]);
		expect(open('Saisir')).toMatchObject([
			{ parentId: next!.id, dueDate: '2027-05-18', afterIds: [open('Compter')[0]!.id] }
		]);
		expect(open('Étape inutile')).toEqual([]);
	});

	it('says who waits, and what can start', async () => {
		const first = await createAction(director, input({ title: 'Première' }));
		const second = await createAction(
			director,
			input({ title: 'Seconde', afterIds: [first.id], personId: ids.yanis })
		);
		const before = await loadBoard(director, today);
		expect(waitingFor(before, first.id).map((one) => one.id)).toEqual([second.id]);
		await cancelAction(director, first.id, { reason: 'Inutile', skip: false }, today);
		const after = await loadBoard(director, today);
		expect(freedBy(after, first.id)).toEqual([expect.stringContaining('« Seconde » (')]);
		expect(viewAction(after, after.actions.get(second.id)!).calledOff).toMatchObject([
			{ title: 'Première' }
		]);
	});

	it('refuses two actions that would wait for each other', async () => {
		const first = await createAction(director, input({ title: 'Première' }));
		const second = await createAction(director, input({ title: 'Seconde', afterIds: [first.id] }));
		await expect(
			updateAction(director, first.id, input({ afterIds: [second.id] }))
		).rejects.toThrow('l’une l’autre');
		await expect(updateAction(director, first.id, input({ afterIds: [first.id] }))).rejects.toThrow(
			'l’une l’autre'
		);
		await expect(createAction(director, input({ afterIds: [first.id] }), first.id)).rejects.toThrow(
			'l’une l’autre'
		);
		const child = await createAction(director, input({ title: 'Étape' }), first.id);
		await expect(
			updateAction(director, child.id, input({ afterIds: [second.id] }))
		).rejects.toThrow('l’une l’autre');
	});

	it('remembers a due date put off, and frees the planned days of the former responsible', async () => {
		const { id } = await createAction(director, input({ personId: ids.yanis }));
		for (const date of ['2027-04-05', '2027-04-07', '2027-04-08']) {
			await db().teamActionSlot.create({ data: { actionId: id, date, minutes: 30 } });
		}
		const { lostMinutes } = await updateAction(
			director,
			id,
			input({ personId: ids.camille, dueDate: '2027-04-30' }),
			today
		);
		expect(lostMinutes).toBe(60);
		expect(await get(id)).toMatchObject({
			dueDate: '2027-04-30',
			firstDueDate: '2027-04-20',
			dueMoves: 1
		});
		expect(await db().teamActionSlot.count({ where: { actionId: id } })).toBe(0);
		expect((await notesOf(id))[0]!.text).toBe(
			'Modifiée : échéance du 20 avr. au 30 avr., responsable : de Yanis à Camille Dorvel'
		);
	});

	it('gives several actions to one person at once', async () => {
		const first = await createAction(director, input());
		const second = await createAction(director, input({ personId: ids.yanis }));
		const own = await createAction(director, input({ personId: ids.camille }));
		await db().teamActionSlot.create({
			data: { actionId: second.id, date: '2027-04-08', minutes: 45 }
		});
		await expect(assignActions(director, [], ids.camille, today)).rejects.toThrow('Cochez');
		expect(
			await assignActions(director, [first.id, second.id, own.id], ids.camille, today)
		).toEqual({ count: 2, name: 'Camille Dorvel', lostMinutes: 45 });
		expect((await get(first.id)).responsibleId).toBe(ids.camille);
	});
});

describe('what the menu shows', () => {
	it('counts mine, then what the others leave waiting for the direction, never twice', async () => {
		await createAction(director, input({ personId: ids.yanis, dueDate: '2027-04-01' }));
		await createAction(director, input({ personId: ids.director, dueDate: '2027-04-01' }));
		await createAction(director, input({ personId: ids.noa, dueDate: '2027-04-01' }));
		await createAction(director, input({ dueDate: '2027-04-30' }));
		await createAction(director, input({ dueDate: '2027-09-30' }));
		const wait = await createAction(director, input({ personId: ids.yanis }));
		await waitAction(yanis, wait.id, { reason: 'Avis', remindDate: today }, today);
		expect(await actionCounters(yanis, today)).toEqual({ '/actions': 2 });
		expect(await actionCounters(camille, today)).toEqual({ '/actions': 0 });
		expect(await actionCounters(director, today)).toEqual({
			'/actions': 2,
			'/actions/pilotage': 2
		});
		expect(await actionCounters(board, today)).toEqual({});
	});

	it('tells someone of the team nothing about the other applications', async () => {
		expect(Object.keys(await countersFor(yanis))).toEqual(['/actions']);
		await setDisabledModules(['actions']);
		expect(await countersFor(yanis)).toEqual({});
		await setDisabledModules([]);
	});
});

it('sees a due date falling on a day off as a risk', async () => {
	const employee = await db().employee.findFirstOrThrow({ where: { userId: camille.id } });
	await saveDays(employee.id, [{ date: '2027-04-15', workedMinutes: null, absence: 'LEAVE' }]);
	const { id } = await createAction(
		director,
		input({ personId: ids.camille, dueDate: '2027-04-15' })
	);
	const loaded = await loadBoard(director, today);
	expect(viewAction(loaded, loaded.actions.get(id)!).risk).toBe('échéance pendant une absence');
	const colleague = await loadBoard(yanis, today);
	expect(viewAction(colleague, colleague.actions.get(id)!)).toMatchObject({
		risk: 'à vérifier avec son responsable',
		pressing: false
	});
});

it('keeps everything through a backup', async () => {
	const parent = await createAction(director, input({ title: 'Première', watcherIds: [ids.noa] }));
	const child = await createAction(director, input({ title: 'Étape' }), parent.id);
	await createAction(director, input({ title: 'Suite', afterIds: [parent.id] }));
	const backup = await readBackup(await createBackup());
	await db().teamAction.updateMany({ data: { parentId: null } });
	await db().teamAction.deleteMany();
	await restoreBackup(backup, { keepAccounts: true });
	const loaded = await loadBoard(director, today);
	expect(loaded.actions.get(child.id)!.parentId).toBe(parent.id);
	expect([...loaded.actions.values()].find((a) => a.title === 'Suite')!.afterIds).toEqual([
		parent.id
	]);
	expect(loaded.actions.get(parent.id)!.watcherIds).toEqual([ids.noa]);
});
