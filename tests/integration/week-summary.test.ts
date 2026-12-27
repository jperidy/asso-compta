import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { serializeAccess } from '#lib/domain/permissions';
import { db } from '#lib/server/db';
import { memoryMail } from '#lib/server/services/mail';
import { addMember, listMembers, setSummary } from '#lib/server/services/team';
import { loadBoard } from '#lib/server/services/team-board';
import {
	isSummaryTime,
	sendWeeklySummaries,
	summaryMail,
	weekSummary
} from '#lib/server/services/week-summary';
import { freshDatabase } from './setup';

// A Monday
const today = '2027-04-05';
const morning = new Date('2027-04-05T06:00:00Z');
const address = 'https://gestion.exemple.test';
let context: Awaited<ReturnType<typeof freshDatabase>>;
let ids: Record<'robin' | 'yanis' | 'noa', number>;

const act = (title: string, responsibleId: number | null, dueDate: string, more = {}) =>
	db().teamAction.create({
		data: {
			title,
			nature: 'ORGANISATION',
			status: 'DOING',
			estimatedMinutes: 60,
			responsibleId,
			dueDate,
			...more
		}
	});
const of = async (id: number) => {
	const summary = weekSummary(await loadBoard(null, today), id);
	return Object.fromEntries(
		summary.sections.map(({ title, lines }) => [
			title,
			lines.map((line) => `${line.title} : ${line.detail}`)
		])
	);
};

beforeAll(async () => {
	vi.stubEnv('MAIL_SINK', 'memory');
	context = await freshDatabase();
	await db().organization.update({
		where: { id: 1 },
		data: {
			disabledModules: '',
			email: 'bureau@exemple.test',
			smtpHost: 'mail.exemple.test',
			smtpFrom: 'bureau@exemple.test'
		}
	});
	for (const [name, level] of [
		['Robin Farigol', 'write'],
		['Yanis Dorvel', 'limited']
	] as const) {
		const email = `${name.split(' ')[0]!.toLowerCase()}@exemple.test`;
		await db().user.create({ data: { name, email, access: serializeAccess({ actions: level }) } });
	}
	await addMember({
		name: 'Noa <Brizalec>',
		email: 'noa@exemple.test',
		personId: null,
		hidden: false,
		summary: true
	});
	const members = await listMembers();
	const id = (name: string) => members.find((member) => member.name.startsWith(name))!.id;
	ids = { robin: id('Robin'), yanis: id('Yanis'), noa: id('Noa') };
	await db().teamEvent.create({
		data: { name: 'Régate', startDate: '2027-04-20', responsibleId: ids.yanis }
	});
	await act('Moteur', ids.yanis, '2027-04-02', {
		watchers: { create: [{ memberId: ids.robin }] }
	});
	await act('Gilets', ids.yanis, '2027-04-11', {
		slots: { create: [{ date: '2027-04-07', minutes: 90 }] }
	});
	await act('Plus tard', ids.yanis, '2027-05-11');
	await act('Résine', ids.yanis, '', {
		status: 'WAIT',
		waitReason: 'livraison',
		remindDate: '2027-04-06'
	});
	await act('Parking', ids.noa, '2027-04-18', { eventId: 1, status: 'TODO' });
	await act('Panneaux', ids.noa, '2027-04-08', { eventId: 1 });
	await act('Lots', null, '2027-04-30');
	await act('Affiche', ids.yanis, '2027-04-03', {
		status: 'DONE',
		doneDate: '2027-04-02',
		watchers: { create: [{ memberId: ids.robin }] }
	});
});
beforeEach(() => {
	memoryMail.sent.length = 0;
});
afterEach(() => {
	memoryMail.reject = () => null;
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await context.dispose();
});

describe('the summary of the week', () => {
	it('tells someone what is late, planned, and what they follow for others', async () => {
		expect(await of(ids.yanis)).toEqual({
			'En retard': ['Moteur : 3 jours de retard'],
			'Prévu cette semaine': [
				'Gilets : Pour le dimanche 11 avril, travail placé mer. 7 (1 h 30)',
				'Résine : Sans date, en attente : livraison, relance le 6 avr.'
			],
			'À suivre pour les personnes sans compte': [
				'Panneaux : Noa <Brizalec>, pour le jeudi 8 avril'
			]
		});
	});

	it('tells the direction about the whole team', async () => {
		expect(await of(ids.robin)).toEqual({
			'Équipe : en retard, à risque ou sans responsable': [
				'Moteur : Yanis Dorvel, 3 jours de retard',
				'Lots : Sans responsable'
			],
			'Actions suivies, faites depuis 7 jours': ['Affiche : Yanis Dorvel, faite le 2 avr.']
		});
	});

	it('tells once what was just given, or given to someone else', async () => {
		const created = await db().teamAction.create({
			data: {
				title: 'Peinture',
				responsibleId: ids.noa,
				formerId: ids.yanis,
				assignedOn: '2027-04-01',
				formerOn: '2027-04-01',
				dueDate: '2027-06-20',
				estimatedMinutes: 60
			}
		});
		expect((await of(ids.noa))['Nouvelles actions qui vous sont confiées']).toEqual([
			'Peinture : Pour le dimanche 20 juin'
		]);
		expect((await of(ids.yanis))['Confiées à quelqu’un d’autre']).toEqual([
			'Peinture : Désormais à Noa <Brizalec>'
		]);
		await db().teamAction.update({ where: { id: created.id }, data: { assignedOn: '2027-03-20' } });
		expect(await of(ids.noa)).not.toHaveProperty('Nouvelles actions qui vous sont confiées');
		await db().teamAction.delete({ where: { id: created.id } });
	});

	it('has no link for someone without an account, who answers the lead of the event', async () => {
		const summary = weekSummary(await loadBoard(null, today), ids.noa);
		expect(summary.replyTo).toBe('yanis@exemple.test');
		expect(summary.closing).toContain('Yanis Dorvel recevra votre réponse');
		const { html, text } = summaryMail(summary, address);
		expect(html + text).not.toContain(address);
		expect(html).toContain('Bonjour Noa');
	});

	it('leaves on Monday from seven, or Tuesday, in French time', () => {
		expect(isSummaryTime(new Date('2027-04-05T04:59:00Z'))).toBe(false);
		expect(isSummaryTime(new Date('2027-04-05T05:00:00Z'))).toBe(true);
		expect(isSummaryTime(new Date('2027-04-05T22:30:00Z'))).toBe(true);
		expect(isSummaryTime(new Date('2027-04-07T08:00:00Z'))).toBe(false);
	});

	it('is sent once to each person who wants it, and again only to those a failure left out', async () => {
		await setSummary(ids.robin, false);
		await db().teamMember.updateMany({ where: { name: 'Admin' }, data: { summary: false } });
		memoryMail.reject = (to) => (to.startsWith('noa') ? { code: 452, message: 'full' } : null);
		const first = await sendWeeklySummaries(address, morning);
		expect(first).toEqual({ sent: 1, failed: 1 });
		memoryMail.reject = () => null;
		// Not at once: an hour later
		expect(await sendWeeklySummaries(address, morning)).toEqual({ sent: 0, failed: 0 });
		const later = new Date(morning.getTime() + 3_600_000);
		expect(await sendWeeklySummaries(address, later)).toEqual({ sent: 1, failed: 0 });
		expect(await sendWeeklySummaries(address, later)).toEqual({ sent: 0, failed: 0 });
		expect(memoryMail.sent.map(({ to, replyTo }) => [to, replyTo])).toEqual([
			['yanis@exemple.test', undefined],
			['noa@exemple.test', 'yanis@exemple.test']
		]);
		expect(memoryMail.sent[0]).toMatchObject({ subject: 'Vos actions du 5 avr. au 11 avr.' });
		expect(memoryMail.sent[0]!.text).toContain(`${address}/actions/fiche/`);
		expect(memoryMail.sent[0]!.html).toContain('Noa &lt;Brizalec&gt;');
	});

	it('is not sent when the part of the application is off, nor when nothing is to be said', async () => {
		await db().teamMember.updateMany({ data: { summaryWeek: '' } });
		await db().pushConfig.updateMany({ data: { lastSummaryWeek: '' } });
		await db().organization.update({ where: { id: 1 }, data: { disabledModules: 'actions' } });
		vi.useFakeTimers({ now: Date.now() + 60_000 });
		expect(await sendWeeklySummaries(address, morning)).toEqual({ sent: 0, failed: 0 });
		vi.useRealTimers();
		expect(memoryMail.sent).toEqual([]);
	});
});
