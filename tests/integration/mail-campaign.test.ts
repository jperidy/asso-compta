import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { memoryMail } from '#lib/server/services/mail';
import {
	blockReason,
	confirmAddress,
	holdAddress,
	inheritUnsubscription,
	listAddresses,
	listNameDoubts,
	recheckAddresses,
	resubscribeByStaff,
	unsubscribeByKey,
	unsubscribeByStaff
} from '#lib/server/services/mail-address';
import type { Criterion } from '#lib/domain/mail-audience';
import {
	audienceChoices,
	countCriteria,
	deleteAudience,
	getAudience,
	listAudiences,
	saveAudience
} from '#lib/server/services/mail-audience';
import {
	addRecipient,
	addressToCorrect,
	cancelSending,
	correctAddress,
	createCampaign,
	getCampaign,
	listRecipients,
	markAddressesReviewed,
	pauseSending,
	processQueue,
	recalculate,
	recipientCounts,
	removeRecipients,
	resumeSending,
	restoreRecipients,
	saveMessage,
	sendTest,
	sendingStats,
	setAudiences,
	startSending,
	testStatus,
	blockers,
	confirmSender,
	passwordRequired
} from '#lib/server/services/mail-campaign';
import {
	createSender,
	deleteSender,
	getSender,
	listSenders,
	makeDefaultSender,
	senderChoices,
	senderOf,
	updateSender
} from '#lib/server/services/mail-sender';
import { hashPassword } from '#lib/server/auth';
import { dumpDatabase, loadDatabase } from '#lib/server/backup/database';
import { unseal } from '#lib/server/secrets';
import { applyImport, savePerson, type PersonInput } from '#lib/server/services/members';
import { clientsCsv, ordersCsv, titlesCsv } from '../fixtures/members';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let userId: number;

beforeAll(async () => {
	process.env.MAIL_SINK = 'memory';
	context = await freshDatabase();
	await applyImport(
		{ clients: clientsCsv, titles: titlesCsv, orders: ordersCsv },
		{ 'Soutien|Don de soutien': { nature: 'OTHER' } },
		['x']
	);
	await db().organization.update({
		where: { id: 1 },
		data: { mailDelayMs: 0, mailBreakerPercent: 5 }
	});
	userId = (await db().user.findFirstOrThrow()).id;
});
afterAll(async () => {
	delete process.env.MAIL_SINK;
	await context.dispose();
});
beforeEach(() => {
	memoryMail.sent.length = 0;
	memoryMail.reject = () => null;
	memoryMail.refuseLogin = () => false;
	memoryMail.logins.length = 0;
});

const audienceByName = async (name: string) =>
	(await db().mailAudience.findFirstOrThrow({ where: { name } })).id;
let campaignId: number;

const membership = (type: string, year = '2026', has = true): Criterion => ({
	kind: 'membership',
	has,
	types: type ? [type] : [],
	years: [year],
	states: []
});
const purchase = (type: string, year = '2026'): Criterion => ({
	kind: 'purchase',
	has: true,
	types: [type],
	product: '',
	years: [year]
});

describe('audiences', () => {
	it('starts without any audience and offers the types found in the data', async () => {
		expect(await listAudiences()).toEqual([]);
		const choices = await audienceChoices();
		expect(choices.membershipTypes).toEqual(['Carte membre annuelle', 'Carte membre estival']);
		expect(choices.licenceTypes).toEqual(['Licence FFV - 18 ans']);
		expect(choices.productTypes).toEqual(['location', 'sortie', 'stage']);
		expect(choices.years).toEqual([2026, 2025]);
	});
	it('counts addresses, before and after saving', async () => {
		// Alice and Bob share one address
		const annual = [membership('Carte membre annuelle')];
		expect((await countCriteria(annual)).addresses).toBe(1);
		await saveAudience('À l’année', annual);
		await saveAudience('Saisonniers', [membership('Carte membre estival')]);
		const list = await listAudiences();
		expect(list.map((a) => [a.name, a.count])).toEqual([
			['Saisonniers', 2],
			['À l’année', 1]
		]);
		expect(list[1]!.summary).toBe('a une cotisation « Carte membre annuelle » — 2026');
	});
	it('finds those who only rent', async () => {
		const id = (
			await saveAudience('Location seule', [purchase('location'), membership('', '2026', false)])
		).id;
		expect((await listAudiences()).find((a) => a.id === id)!.count).toBe(1);
		await deleteAudience(id);
	});
	it('takes the accounts for users, and crosses them with the register otherwise', async () => {
		const user: Criterion = { kind: 'user', has: true, users: 'admin' };
		expect((await countCriteria([user])).addresses).toBe(1);
		expect((await countCriteria([user, membership('')])).addresses).toBe(0);
	});
	it('edits an audience and refuses a name already taken', async () => {
		const { id } = await saveAudience('Brouillon', []);
		await saveAudience('Brouillon', [purchase('stage')], id);
		expect((await getAudience(id)).criteria).toEqual([purchase('stage')]);
		await expect(saveAudience('Saisonniers', [], id)).rejects.toThrow(/déjà ce nom/);
		await expect(saveAudience(' ', [])).rejects.toThrow(/nom/);
		const long = Array.from({ length: 60 }, () => purchase('stage'));
		await expect(saveAudience('Longue', long)).rejects.toThrow(/trop longue/);
		await deleteAudience(id);
	});
	it('reads an audience of the former format, and writes to nobody when it cannot', async () => {
		const save = (name: string, criteria: object) =>
			db().mailAudience.create({ data: { name, criteria: JSON.stringify(criteria) } });
		// As a title imported by a former version
		await db().subscription.updateMany({
			where: { sourceTitle: { contains: 'estival' } },
			data: { category: 'SEASONAL' }
		});
		const known = await save('Ancienne', { years: [2026], categories: ['SEASONAL'] });
		const lost = await save('Perdue', { years: [2026] });
		const list = await listAudiences();
		expect(list.find((a) => a.id === known.id)!.count).toBe(2);
		expect(list.find((a) => a.id === lost.id)).toMatchObject({ count: 0, criteria: null });
		await deleteAudience(known.id);
		await deleteAudience(lost.id);
	});
});

describe('the public of a message', () => {
	it('groups people by address and sets the doubtful ones aside', async () => {
		campaignId = (await createCampaign(userId)).id;
		await setAudiences(campaignId, [
			await audienceByName('À l’année'),
			await audienceByName('Saisonniers')
		]);
		const rows = await listRecipients(campaignId);
		expect(rows.map((r) => r.address.email).sort()).toEqual([
			'famille@exemple.test',
			'test@exemple.test',
			'zoe@exemple.test'
		]);
		const family = rows.find((r) => r.address.email === 'famille@exemple.test')!;
		expect(family.peopleList.map((p) => p.firstName).sort()).toEqual(['Alice', 'Bob']);
		expect(rows.find((r) => r.address.email === 'test@exemple.test')!.state).toBe('SKIPPED');
		expect((await recipientCounts(campaignId)).kept).toBe(2);
	});
	it('removes and adds for this message only, never touching the audience', async () => {
		const before = (await listAudiences()).map((a) => a.count);
		const zoe = (await listRecipients(campaignId)).find(
			(r) => r.address.email === 'zoe@exemple.test'
		)!;
		await removeRecipients(campaignId, [zoe.id]);
		expect((await recipientCounts(campaignId)).kept).toBe(1);
		await addRecipient(campaignId, { email: 'invite@exemple.test', name: 'Invité Exemple' });
		expect((await listRecipients(campaignId, 'added')).map((r) => r.address.email)).toEqual([
			'invite@exemple.test'
		]);
		await recalculate(campaignId);
		expect((await listRecipients(campaignId, 'removed')).map((r) => r.address.email)).toEqual([
			'zoe@exemple.test'
		]);
		expect(await listRecipients(campaignId, 'added')).toHaveLength(1);
		expect((await listAudiences()).map((a) => a.count)).toEqual(before);
		await restoreRecipients(campaignId, [zoe.id]);
		expect((await recipientCounts(campaignId)).kept).toBe(3);
	});
	it('refuses an address typed by hand that is wrong or unsubscribed', async () => {
		await expect(addRecipient(campaignId, { email: 'pas une adresse' })).rejects.toThrow();
		const row = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'invite@exemple.test' }
		});
		await unsubscribeByKey(row.key);
		await expect(addRecipient(campaignId, { email: 'invite@exemple.test' })).rejects.toThrow(
			/désinscrit/
		);
		await resubscribeByStaff(row.id, 'Demandé par téléphone');
	});
	it('puts an address aside by hand until it is declared good, and it wins over a prepared message', async () => {
		const held = await holdAddress('zoe@exemple.test', 'Faute de frappe probable', 'à confirmer');
		expect((await listRecipients(campaignId, 'held')).map((r) => r.address.email)).toContain(
			'zoe@exemple.test'
		);
		await recalculate(campaignId);
		expect((await recipientCounts(campaignId)).kept).toBe(2);
		await confirmAddress(held);
		await recalculate(campaignId);
		expect((await recipientCounts(campaignId)).kept).toBe(3);
	});
});

describe('the test and the checks before sending', () => {
	it('refuses to send until addresses are checked and a test has been sent', async () => {
		await saveMessage(
			campaignId,
			{
				subject: 'Ouverture de la saison',
				preview: 'Les inscriptions',
				body: '## Bonjour\n\nLes stages ouvrent.',
				signer: 'Robin'
			},
			userId
		);
		const campaign = await getCampaign(campaignId);
		const { stops } = await blockers(campaign, userId);
		expect(stops.join('\n')).toMatch(/vérifiées/);
		expect(stops.join('\n')).toMatch(/Aucun test/);
		await expect(startSending(campaignId, userId)).rejects.toThrow();
	});
	it('sends a test to any address, even an unsubscribed one, without changing a state', async () => {
		const jean = await db().mailAddress.create({
			data: { email: 'moi@exemple.test', key: 'a'.repeat(32), status: 'UNSUBSCRIBED' }
		});
		const results = await sendTest(campaignId, userId, ['moi@exemple.test', 'autre@exemple.test']);
		expect(results.map((r) => r.ok)).toEqual([true, true]);
		const mail = memoryMail.sent[0]!;
		expect(mail.subject).toBe('[TEST] Ouverture de la saison');
		expect(mail.html).toContain('ne désinscrit personne');
		expect((await db().mailAddress.findUniqueOrThrow({ where: { id: jean.id } })).status).toBe(
			'UNSUBSCRIBED'
		);
		expect(await db().mailRecipient.count({ where: { state: 'SENT' } })).toBe(0);
		expect((await testStatus(await getCampaign(campaignId))).state).toBe('fresh');
	});
	it('asks for a new test when the message changed, and refuses more than five addresses', async () => {
		await saveMessage(
			campaignId,
			{
				subject: 'Ouverture de la saison 2027',
				preview: '',
				body: 'Texte',
				signer: ''
			},
			userId
		);
		expect((await testStatus(await getCampaign(campaignId))).state).toBe('stale');
		await expect(
			sendTest(campaignId, userId, [
				'a@exemple.test',
				'b@exemple.test',
				'c@exemple.test',
				'd@exemple.test',
				'e@exemple.test',
				'f@exemple.test'
			])
		).rejects.toThrow(/Au plus 5/);
		await sendTest(campaignId, userId, ['moi@exemple.test']);
		expect((await testStatus(await getCampaign(campaignId))).state).toBe('fresh');
	});
});

describe('sending', () => {
	it('writes one message per address with the unsubscription link and headers', async () => {
		await markAddressesReviewed(campaignId);
		memoryMail.sent.length = 0;
		await startSending(campaignId, userId);
		const summary = await processQueue({ seconds: 20 });
		expect(summary.sent).toBe(3);
		expect(memoryMail.sent.map((m) => m.to).sort()).toEqual([
			'famille@exemple.test',
			'invite@exemple.test',
			'zoe@exemple.test'
		]);
		const family = memoryMail.sent.find((m) => m.to === 'famille@exemple.test')!;
		expect(family.html).toContain('Bonjour Alice et Bob,');
		const key = (
			await db().mailAddress.findUniqueOrThrow({ where: { email: 'famille@exemple.test' } })
		).key;
		expect(family.headers!['List-Unsubscribe']).toBe(
			`<http://localhost:3000/desinscription/${key}>`
		);
		expect(family.headers!['List-Unsubscribe-Post']).toBeUndefined();
		expect((await getCampaign(campaignId)).state).toBe('SENT');
		expect((await sendingStats(campaignId)).sent).toBe(3);
	});
	it('does not send twice', async () => {
		memoryMail.sent.length = 0;
		await processQueue({ seconds: 5 });
		expect(memoryMail.sent).toEqual([]);
	});
	it('obeys an unsubscription made while the message is leaving', async () => {
		const id = (await createCampaign(userId)).id;
		await saveMessage(id, { subject: 'Rappel', preview: '', body: 'Texte', signer: '' }, userId);
		await addRecipient(id, { email: 'un@exemple.test' });
		await addRecipient(id, { email: 'deux@exemple.test' });
		await markAddressesReviewed(id);
		await sendTest(id, userId, ['moi@exemple.test']);
		await startSending(id, userId);
		const deux = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'deux@exemple.test' }
		});
		await unsubscribeByKey(deux.key);
		memoryMail.sent.length = 0;
		await processQueue({ seconds: 5 });
		expect(memoryMail.sent.map((m) => m.to)).toEqual(['un@exemple.test']);
		const skipped = await db().mailRecipient.findFirstOrThrow({
			where: { campaignId: id, state: 'SKIPPED' }
		});
		expect(skipped.reason).toMatch(/Désinscrite|désinscrite/);
	});
	it('can be paused, resumed and cancelled', async () => {
		const id = (await createCampaign(userId)).id;
		await saveMessage(id, { subject: 'Pause', preview: '', body: 'Texte', signer: '' }, userId);
		await addRecipient(id, { email: 'pause@exemple.test' });
		await markAddressesReviewed(id);
		await sendTest(id, userId, ['moi@exemple.test']);
		await startSending(id, userId);
		await pauseSending(id);
		memoryMail.sent.length = 0;
		await processQueue({ seconds: 5 });
		expect(memoryMail.sent).toEqual([]);
		await resumeSending(id, userId);
		await cancelSending(id);
		expect((await getCampaign(id)).state).toBe('CANCELLED');
		await processQueue({ seconds: 5 });
		expect(memoryMail.sent).toEqual([]);
	});
	it('pauses by itself when too many messages are refused', async () => {
		const id = (await createCampaign(userId)).id;
		await saveMessage(
			id,
			{ subject: 'Disjoncteur', preview: '', body: 'Texte', signer: '' },
			userId
		);
		for (let i = 0; i < 30; i++) await addRecipient(id, { email: `faux${i}@exemple.test` });
		await markAddressesReviewed(id);
		await sendTest(id, userId, ['moi@exemple.test']);
		memoryMail.reject = (to) =>
			to.startsWith('faux') ? { code: 550, message: '550 5.1.1 Boîte inexistante' } : null;
		await startSending(id, userId);
		const summary = await processQueue({ seconds: 20 });
		expect(summary.paused).toMatch(/refusés/);
		const campaign = await getCampaign(id);
		expect(campaign.state).toBe('PAUSED');
		expect(summary.failed).toBeGreaterThanOrEqual(20);
		expect(summary.failed).toBeLessThan(30);
		const bounced = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'faux0@exemple.test' }
		});
		expect(bounced.status).toBe('BOUNCED');
	});
	it('retries a temporary error later and gives up after three tries', async () => {
		const id = (await createCampaign(userId)).id;
		await saveMessage(
			id,
			{ subject: 'Temporaire', preview: '', body: 'Texte', signer: '' },
			userId
		);
		await addRecipient(id, { email: 'lent@exemple.test' });
		await markAddressesReviewed(id);
		await sendTest(id, userId, ['moi@exemple.test']);
		memoryMail.reject = (to) =>
			to.startsWith('lent') ? { code: 451, message: '451 réessayez plus tard' } : null;
		await startSending(id, userId);
		let clock = Date.now();
		for (let i = 0; i < 3; i++) {
			await processQueue({ seconds: 5, now: () => new Date(clock) });
			clock += 4 * 3_600_000;
		}
		const row = await db().mailRecipient.findFirstOrThrow({ where: { campaignId: id } });
		expect(row.state).toBe('FAILED');
		expect(row.attempts).toBe(3);
		expect(
			(await db().mailAddress.findUniqueOrThrow({ where: { email: 'lent@exemple.test' } })).status
		).toBe('ACTIVE');
	});
});

describe('the address messages leave from', () => {
	it('keeps several, one by default, and the message chooses', async () => {
		await db().organization.update({
			where: { id: 1 },
			data: { smtpFrom: 'compta@exemple.test', mailReplyTo: 'reponses@exemple.test' }
		});
		expect((await senderOf(null)).email).toBe('compta@exemple.test');
		const first = await createSender({
			name: 'Secrétariat',
			email: 'Secretariat@Exemple.test',
			replyTo: ''
		});
		const second = await createSender({
			name: 'Stages',
			email: 'stages@exemple.test',
			replyTo: 'moniteurs@exemple.test'
		});
		expect(first.isDefault).toBe(true);
		expect(second.isDefault).toBe(false);
		expect(first.email).toBe('secretariat@exemple.test');
		await expect(
			createSender({ name: 'Doublon', email: 'stages@exemple.test', replyTo: '' })
		).rejects.toThrow(/existe déjà/);
		await expect(
			createSender({ name: 'x', email: 'pas une adresse', replyTo: '' })
		).rejects.toThrow(/valide/);

		const id = (await createCampaign(userId)).id;
		await saveMessage(
			id,
			{ subject: 'Stage', preview: '', body: 'Texte', signer: 'Le bureau' },
			userId
		);
		await sendTest(id, userId, ['moi@exemple.test']);
		expect(memoryMail.sent.at(-1)).toMatchObject({
			from: { name: 'Secrétariat', address: 'secretariat@exemple.test' },
			replyTo: 'reponses@exemple.test'
		});
		const before = (await testStatus(await getCampaign(id))).state;
		expect(before).toBe('fresh');

		await saveMessage(
			id,
			{
				subject: 'Stage',
				preview: '',
				body: 'Texte',
				signer: 'Le bureau',
				senderId: second.id
			},
			userId
		);
		expect((await testStatus(await getCampaign(id))).state).toBe('stale');
		await sendTest(id, userId, ['moi@exemple.test']);
		expect(memoryMail.sent.at(-1)).toMatchObject({
			from: { name: 'Stages', address: 'stages@exemple.test' },
			replyTo: 'moniteurs@exemple.test'
		});
		await expect(
			saveMessage(
				id,
				{ subject: 'Stage', preview: '', body: 'Texte', signer: '', senderId: 99999 },
				userId
			)
		).rejects.toThrow(/introuvable/);
	});
	it('refuses to remove the default one while others exist, and falls back to it', async () => {
		const [first, second] = await listSenders();
		await expect(deleteSender(first!.id)).rejects.toThrow(/par défaut/);
		await updateSender(second!.id, {
			name: 'Stages et sorties',
			email: second!.email,
			replyTo: ''
		});
		const id = (await db().mailCampaign.findFirstOrThrow({ where: { senderId: second!.id } })).id;
		await deleteSender(second!.id);
		expect((await getCampaign(id)).senderId).toBeNull();
		expect((await senderOf((await getCampaign(id)).senderId)).email).toBe(first!.email);
		await makeDefaultSender(first!.id);
	});
});

describe('the mailbox and the people of an address', () => {
	const text = { subject: 'Droits', preview: '', body: 'Texte', signer: '' };
	const person = async (name: string, access: string) =>
		(
			await db().user.create({
				data: { name, email: `${name.toLowerCase()}@exemple.test`, access, passwordHash: 'x' }
			})
		).id;
	let writer: number;
	let reader: number;
	let own: number;

	beforeAll(async () => {
		await db().organization.update({
			where: { id: 1 },
			data: { smtpUser: 'general@exemple.test' }
		});
		writer = await person('Farigol', 'communication:write');
		reader = await person('Dorvel', 'communication:read');
	});

	it('sends through the mailbox of the address once its password is saved, sealed', async () => {
		const created = await createSender({
			name: 'Bureau',
			email: 'bureau@exemple.test',
			replyTo: '',
			password: 'secret-bureau'
		});
		own = created.id;
		expect(created).not.toHaveProperty('smtpPassword');
		expect(JSON.stringify(await listSenders())).not.toMatch(/smtpPassword|secret-bureau/);
		const { smtpPassword } = await db().mailSender.findUniqueOrThrow({
			where: { id: own },
			select: { smtpPassword: true }
		});
		expect(smtpPassword).not.toContain('secret');
		expect(unseal(smtpPassword)).toBe('secret-bureau');
		expect(JSON.stringify(await db().activityLog.findMany())).not.toContain('secret-bureau');

		const id = (await createCampaign(userId)).id;
		await saveMessage(id, text, userId);
		await sendTest(id, userId, ['moi@exemple.test']);
		await saveMessage(id, { ...text, senderId: own }, userId);
		await sendTest(id, userId, ['moi@exemple.test']);
		expect(memoryMail.logins).toEqual(['general@exemple.test', 'bureau@exemple.test']);
	});

	it('keeps, replaces or forgets the password', async () => {
		const base = { name: 'Bureau', email: 'bureau@exemple.test', replyTo: '' };
		await updateSender(own, base);
		expect((await getSender(own)).hasPassword).toBe(true);
		await expect(updateSender(own, { ...base, email: 'autre@exemple.test' })).rejects.toThrow(
			/L’adresse change/
		);
		memoryMail.refuseLogin = () => true;
		await expect(updateSender(own, { ...base, password: 'faux' })).rejects.toThrow(/refuse/);
		await updateSender(own, { ...base, forgetPassword: true });
		expect((await getSender(own)).hasPassword).toBe(false);
		memoryMail.refuseLogin = () => false;
		await updateSender(own, { ...base, password: 'nouveau' });
		expect((await getSender(own)).hasPassword).toBe(true);
	});

	it('lets only the chosen people write from it', async () => {
		const base = { name: 'Bureau', email: 'bureau@exemple.test', replyTo: '', restricted: true };
		await expect(updateSender(own, { ...base, userIds: [] })).rejects.toThrow(/au moins/);
		// Reading the messages is not enough to send any
		await expect(updateSender(own, { ...base, userIds: [reader] })).rejects.toThrow(/au moins/);
		await updateSender(own, { ...base, userIds: [writer, reader] });
		expect((await getSender(own)).users.map((u) => u.id)).toEqual([writer]);

		const id = (await createCampaign(writer)).id;
		await expect(saveMessage(id, { ...text, senderId: own }, userId)).rejects.toThrow(/droit/);
		await saveMessage(id, { ...text, senderId: own }, writer);
		// The administrator may still correct the text, not send it
		await saveMessage(id, { ...text, body: 'Corrigé', senderId: own }, userId);
		await expect(sendTest(id, userId, ['moi@exemple.test'])).rejects.toThrow(/droit/);
		await addRecipient(id, { email: 'droits@exemple.test' });
		await markAddressesReviewed(id);
		await sendTest(id, writer, ['moi@exemple.test']);
		await expect(startSending(id, userId)).rejects.toThrow(/droit/);
		await startSending(id, writer);
		await pauseSending(id);
		await expect(resumeSending(id, userId)).rejects.toThrow(/droit/);
		await resumeSending(id, writer);
		await cancelSending(id);

		expect((await senderChoices(userId, null)).senders.map((s) => s.id)).not.toContain(own);
		expect(await senderChoices(userId, own)).toMatchObject({ senderId: own, allowed: false });
		expect((await senderChoices(writer, null)).senders.map((s) => s.id)).toContain(own);
	});

	it('also protects the default address, used when a message names none', async () => {
		const before = (await listSenders()).find((s) => s.isDefault)!.id;
		await makeDefaultSender(own);
		const id = (await createCampaign(userId)).id;
		await saveMessage(id, text, userId);
		await expect(sendTest(id, userId, ['moi@exemple.test'])).rejects.toThrow(/droit/);
		expect((await senderChoices(userId, null)).senderId).toBe(before);
		await makeDefaultSender(before);
	});

	it('pauses when the server refuses the account, without blaming the recipient', async () => {
		const id = (await createCampaign(writer)).id;
		await saveMessage(id, { ...text, senderId: own }, writer);
		await addRecipient(id, { email: 'innocent@exemple.test' });
		await markAddressesReviewed(id);
		await sendTest(id, writer, ['moi@exemple.test']);
		await startSending(id, writer);
		memoryMail.refuseLogin = (user) => user === 'bureau@exemple.test';
		await processQueue({ seconds: 5 });
		const campaign = await getCampaign(id);
		expect(campaign.state).toBe('PAUSED');
		expect(campaign.pausedReason).toMatch(/refuse l’expéditeur bureau@exemple.test/);
		const address = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'innocent@exemple.test' }
		});
		expect(address.status).not.toBe('BOUNCED');
		memoryMail.refuseLogin = () => false;
		await resumeSending(id, writer);
		await processQueue({ seconds: 5 });
		expect((await getCampaign(id)).state).toBe('SENT');
	});

	it('comes back from a backup with its password and its people', async () => {
		const dump = await dumpDatabase();
		await updateSender(own, {
			name: 'Bureau',
			email: 'bureau@exemple.test',
			replyTo: '',
			forgetPassword: true,
			restricted: false
		});
		await loadDatabase(dump, { keepAccounts: true });
		expect((await getSender(own)).users.map((u) => u.id)).toEqual([writer]);
		await loadDatabase(dump);
		expect(await getSender(own)).toMatchObject({ hasPassword: true, restricted: true });
		expect((await getSender(own)).users.map((u) => u.id)).toEqual([writer]);
	});
});

describe('the password asked for a large sending', () => {
	it('asks again above the threshold, refuses a wrong one and never above zero', async () => {
		const password = 'a long enough password';
		const user = await db().user.update({
			where: { id: userId },
			data: { passwordHash: await hashPassword(password), active: true }
		});
		const id = (await createCampaign(userId)).id;
		for (const email of ['a1@exemple.test', 'a2@exemple.test', 'a3@exemple.test'])
			await addRecipient(id, { email });
		await db().organization.update({ where: { id: 1 }, data: { mailPasswordAbove: 2 } });
		expect(await passwordRequired(id)).toBe(true);
		await expect(confirmSender(id, user.email, '')).rejects.toThrow('Ressaisissez');
		await expect(confirmSender(id, user.email, 'not the password')).rejects.toThrow('incorrect');
		await expect(confirmSender(id, user.email, password)).resolves.toBeUndefined();
		await db().organization.update({ where: { id: 1 }, data: { mailPasswordAbove: 3 } });
		expect(await passwordRequired(id)).toBe(false);
		await db().organization.update({ where: { id: 1 }, data: { mailPasswordAbove: 0 } });
		expect(await passwordRequired(id)).toBe(false);
		await expect(confirmSender(id, user.email, '')).resolves.toBeUndefined();
	});
});

describe('correcting an address', () => {
	const input = (firstName: string, email: string): PersonInput => ({
		kind: 'INDIVIDUAL',
		organisationType: '',
		organisationName: '',
		lastName: 'Corrige',
		firstName,
		birthDate: '1990-01-01',
		email,
		mobile: '',
		phone: '',
		address: '',
		zipCode: '',
		city: '',
		country: '',
		passportNumber: '',
		note: ''
	});
	const find = (email: string) => db().mailAddress.findUnique({ where: { email } });
	const wrong = async (email: string) => (await find(email))!.id;

	it('changes the people who share it and the drafts, and the wrong one goes away', async () => {
		const one = await savePerson(input('Ana', 'corrige@gamil.com'));
		const two = await savePerson(input('Eli', 'corrige@gamil.com'));
		const draft = (await createCampaign(userId)).id;
		await setAudiences(draft, [
			(await saveAudience('Tous', [{ kind: 'person', has: true, traits: ['INDIVIDUAL'] }])).id
		]);
		await markAddressesReviewed(draft);
		const id = await wrong('corrige@gamil.com');
		expect((await addressToCorrect(id)).people.map((p) => p.name)).toEqual([
			'Ana Corrige',
			'Eli Corrige'
		]);
		expect(await correctAddress(id, ' Corrige@Gmail.com ')).toEqual({
			email: 'corrige@gmail.com',
			people: 2,
			blocked: null
		});
		for (const { id: personId } of [one, two])
			expect(await db().person.findUniqueOrThrow({ where: { id: personId } })).toMatchObject({
				email: 'corrige@gmail.com',
				editedFields: 'email'
			});
		expect(await find('corrige@gamil.com')).toBeNull();
		const row = (await listRecipients(draft, 'all', 'corrige'))[0]!;
		expect(row).toMatchObject({ state: 'PENDING', blocked: null });
		expect(row.peopleList).toHaveLength(2);
		expect((await getCampaign(draft)).addressesReviewedAt).toBeNull();

		// Corrected into an address already in the message: one row for both
		await savePerson(input('Isa', 'corrige@gmial.com'));
		await recalculate(draft);
		await correctAddress(await wrong('corrige@gmial.com'), 'corrige@gmail.com');
		const rows = await listRecipients(draft, 'all', 'corrige');
		expect(rows).toHaveLength(1);
		expect(rows[0]!.peopleList).toHaveLength(3);
	});
	it('checks the whole register again, and keeps what was decided by hand', async () => {
		for (const [i, name] of ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq'].entries())
			await savePerson({ ...input(`P${i}`, 'commune@gmail.com'), lastName: name });
		await savePerson(input('Bla', 'blabla@gmail.com'));
		const blabla = (await find('blabla@gmail.com'))!;
		expect(blabla.quality).toBe('SUSPECT');
		// As if it had been entered before the rule existed
		await db().mailAddress.update({
			where: { id: blabla.id },
			data: { quality: 'UNPROVEN', qualityReason: '' }
		});
		expect((await find('commune@gmail.com'))!.quality).toBe('UNPROVEN');
		expect((await recheckAddresses()).doubtful).toBe(2);
		expect((await find('blabla@gmail.com'))!.quality).toBe('SUSPECT');
		const shared = (await find('commune@gmail.com'))!;
		expect(shared.qualityReason).toMatch(/familles différentes/);
		expect((await addressToCorrect(shared.id)).strangers).toBe(true);
		// A later look at the address alone does not forget what the full check saw
		await savePerson({ ...input('P9', 'commune@gmail.com'), lastName: 'Six' });
		expect((await find('commune@gmail.com'))!.quality).toBe('SUSPECT');
		await confirmAddress(shared.id);
		expect((await recheckAddresses()).doubtful).toBe(0);
		expect(blockReason((await find('commune@gmail.com'))!)).toBeNull();
	});
	it('lists the addresses close to the name without blocking them, until they are settled', async () => {
		const doubts = async () => (await listNameDoubts()).map((d) => [d.address.email, d.suggestion]);
		await savePerson({ ...input('Milo', 'milo.verdgon@gmail.com'), lastName: 'Verdugon' });
		await savePerson({ ...input('Ondine', 'ondine.plumvance@gmail.com'), lastName: 'Plumevance' });
		expect(await doubts()).toEqual([
			['milo.verdgon@gmail.com', 'milo.verdugon@gmail.com'],
			['ondine.plumvance@gmail.com', 'ondine.plumevance@gmail.com']
		]);
		const milo = (await find('milo.verdgon@gmail.com'))!;
		expect(blockReason(milo)).toBeNull();
		expect((await addressToCorrect(milo.id)).byName).toBe('milo.verdugon@gmail.com');
		await confirmAddress(milo.id);
		await correctAddress(await wrong('ondine.plumvance@gmail.com'), 'ondine.plumevance@gmail.com');
		expect(await doubts()).toEqual([]);
	});
	it('keeps the wrong one for a message already sent, without watching it any more', async () => {
		const address = await db().mailAddress.create({
			data: { email: 'parti@gamil.com', key: 'c'.repeat(32), status: 'BOUNCED' }
		});
		const sent = await createCampaign(userId);
		await db().mailCampaign.update({ where: { id: sent.id }, data: { state: 'SENT' } });
		await db().mailRecipient.create({
			data: { campaignId: sent.id, addressId: address.id, state: 'FAILED' }
		});
		await correctAddress(address.id, 'parti@gmail.com');
		expect((await listRecipients(sent.id))[0]!.address.email).toBe('parti@gamil.com');
		expect((await listAddresses()).map((a) => a.email)).not.toContain('parti@gamil.com');
		expect(blockReason((await find('parti@gamil.com'))!)).toBe('Corrigée en parti@gmail.com');
	});
	it('refuses a wrong, unchanged or unsubscribed address, and says when the new one is blocked', async () => {
		await savePerson(input('Oli', 'oli@gamil.com'));
		const id = await wrong('oli@gamil.com');
		await expect(correctAddress(id, 'oli@@gmail.com')).rejects.toThrow(/@/);
		await expect(correctAddress(id, 'OLI@gamil.com')).rejects.toThrow(/même adresse/);
		await unsubscribeByStaff('oli@gmail.com', 'Par téléphone');
		expect((await correctAddress(id, 'oli@gmail.com')).blocked).toBe('Désinscrite');
		await expect(correctAddress(await wrong('oli@gmail.com'), 'x@gmail.com')).rejects.toThrow(
			/ne veut plus/
		);
	});
});

describe('unsubscription', () => {
	it('is inherited by a new address of the same person, and only the staff can undo it', async () => {
		await unsubscribeByStaff('ancienne@exemple.test', 'Demandé par téléphone');
		await inheritUnsubscription('ancienne@exemple.test', 'nouvelle@exemple.test');
		const heir = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'nouvelle@exemple.test' }
		});
		expect(heir.status).toBe('UNSUBSCRIBED');
		expect(heir.inheritedFrom).toBe('ancienne@exemple.test');
		await expect(resubscribeByStaff(heir.id, '  ')).rejects.toThrow(/raison/);
	});
	it('is inherited when a person is corrected in the register', async () => {
		const input = {
			kind: 'INDIVIDUAL',
			organisationType: '',
			organisationName: '',
			lastName: 'Exemple',
			firstName: 'Lou',
			birthDate: '1999-01-01',
			email: 'lou@exemple.test',
			mobile: '',
			phone: '',
			address: '',
			zipCode: '',
			city: '',
			country: '',
			passportNumber: '',
			note: ''
		} satisfies PersonInput;
		const person = await savePerson(input);
		const old = await db().mailAddress.findUniqueOrThrow({ where: { email: 'lou@exemple.test' } });
		await unsubscribeByKey(old.key);
		await savePerson({ ...input, email: 'lou.nouveau@exemple.test' }, person.id);
		expect(
			(await db().mailAddress.findUniqueOrThrow({ where: { email: 'lou.nouveau@exemple.test' } }))
				.status
		).toBe('UNSUBSCRIBED');
	});
	it('refuses a bad key', async () => {
		await expect(unsubscribeByKey('nope')).rejects.toThrow(/pas valable/);
	});
});

describe('safety in development', () => {
	it('refuses a group sending outside production without the local sink', async () => {
		const { bulkRefusal } = await import('#lib/server/services/mail');
		expect(bulkRefusal('http://localhost:3000')).toBeNull();
		delete process.env.MAIL_SINK;
		try {
			expect(bulkRefusal('http://localhost:3000')).toMatch(/MAIL_SINK/);
			expect(bulkRefusal('https://compta.exemple.org')).toBeNull();
		} finally {
			process.env.MAIL_SINK = 'memory';
		}
	});
});
