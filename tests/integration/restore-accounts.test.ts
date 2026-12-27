import { afterAll, beforeAll, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { dumpDatabase, loadDatabase, type Dump } from '#lib/server/backup/database';
import { createCampaign } from '#lib/server/services/mail-campaign';
import { createSender, getSender } from '#lib/server/services/mail-sender';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let dump: Dump;
let sender: number;
const ids: Record<string, number> = {};
const address = (name: string) => `${name.toLowerCase()}@exemple.test`;

const account = async (name: string) => {
	const data = { name, email: address(name), access: 'communication:write', passwordHash: 'x' };
	return (await db().user.create({ data })).id;
};

beforeAll(async () => {
	context = await freshDatabase();
	for (const name of ['Farigol', 'Dorvel']) {
		const userId = await account(name);
		ids[name] = (await createCampaign(userId)).id;
		await db().mailTestAddress.create({ data: { userId, email: `essai-${address(name)}` } });
		await db().mailTestSend.create({
			data: { campaignId: ids[name], userId, email: address(name), contentHash: 'x', ok: true }
		});
		await db().activityLog.create({
			data: { userId, userName: name, action: `Essai ${name}`, entityType: 'Test' }
		});
	}
	sender = (
		await createSender({
			name: 'Bureau',
			email: 'bureau@exemple.test',
			replyTo: '',
			restricted: true,
			userIds: (await db().user.findMany({ where: { name: { in: ['Farigol', 'Dorvel'] } } })).map(
				(user) => user.id
			)
		})
	).id;
	dump = await dumpDatabase();

	// The other installation: Farigol has another number, theirs belongs to Verdugon, Dorvel is unknown
	const { id: former } = await db().user.findUniqueOrThrow({
		where: { email: address('Farigol') }
	});
	await db().mailCampaign.deleteMany();
	await db().mailTestAddress.deleteMany();
	await db().user.deleteMany({ where: { name: { in: ['Farigol', 'Dorvel'] } } });
	await db().user.create({
		data: { id: former, name: 'Verdugon', email: address('Verdugon'), passwordHash: 'x' }
	});
	await account('Farigol');
	await loadDatabase(dump, { keepAccounts: true });
});
afterAll(() => context.dispose());

const user = (name: string) => db().user.findUniqueOrThrow({ where: { email: address(name) } });

it('gives everything back to the same person, whatever their number', async () => {
	const { id } = await user('Farigol');
	const campaign = await db().mailCampaign.findUniqueOrThrow({ where: { id: ids.Farigol } });
	expect(campaign.authorId).toBe(id);
	expect(await db().mailTestAddress.findMany()).toMatchObject([
		{ userId: id, email: `essai-${address('Farigol')}` }
	]);
	const test = await db().mailTestSend.findFirstOrThrow({ where: { campaignId: ids.Farigol } });
	expect(test.userId).toBe(id);
	const log = await db().activityLog.findFirstOrThrow({ where: { action: 'Essai Farigol' } });
	expect(log.userId).toBe(id);
	expect((await getSender(sender)).users.map((u) => u.name)).toEqual(['Farigol']);
});

it('keeps the author of a message who has no account here, without letting them in', async () => {
	const author = await user('Dorvel');
	expect(author).toMatchObject({ name: 'Dorvel', active: false, access: '', passwordHash: '' });
	const campaign = await db().mailCampaign.findUniqueOrThrow({ where: { id: ids.Dorvel } });
	expect(campaign.authorId).toBe(author.id);
	const log = await db().activityLog.findFirstOrThrow({ where: { action: 'Essai Dorvel' } });
	expect(log).toMatchObject({ userName: 'Dorvel' });
});

it('leaves the current accounts as they are', async () => {
	expect(await user('Verdugon')).toMatchObject({ active: true, passwordHash: 'x' });
	expect(await db().user.count()).toBe(4);
	await loadDatabase(dump, { keepAccounts: true });
	expect(await db().user.count()).toBe(4);
});
