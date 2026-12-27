import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import {
	findTwins,
	joinBilling,
	joinTwins,
	separateBilling,
	writeBilling,
	type BillingInput
} from '#lib/server/services/contact-links';
import { listDirectory, type DirectoryFilter } from '#lib/server/services/directory-list';
import { countCriteria, resolveAudiences, saveAudience } from '#lib/server/services/mail-audience';
import { createCampaign, getCampaign, setPublic } from '#lib/server/services/mail-campaign';
import {
	addToMailingList,
	createMailingList,
	deleteMailingList,
	findContacts,
	getMailingList,
	listMailingLists,
	removeFromMailingList,
	renameMailingList
} from '#lib/server/services/mail-lists';
import { addManualTitle, savePerson, type PersonInput } from '#lib/server/services/members';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const person = (extra: Partial<PersonInput>): PersonInput => ({
	kind: 'INDIVIDUAL',
	organisationType: '',
	organisationName: '',
	lastName: '',
	firstName: '',
	birthDate: '',
	email: '',
	mobile: '',
	phone: '',
	address: '',
	zipCode: '',
	city: '',
	country: '',
	passportNumber: '',
	note: '',
	...extra
});
const billing = (extra: Partial<BillingInput>): BillingInput => ({
	supplier: false,
	client: true,
	name: 'Zoé Farigol',
	attention: '',
	siret: '',
	iban: '',
	notes: '',
	defaultCategoryId: null,
	...extra
});
const filter: DirectoryFilter = {
	q: '',
	criteria: [],
	date: '2026-06-01',
	household: null,
	view: null
};
const all = { people: true, partners: true };
const names = async (extra: Partial<DirectoryFilter> = {}, scope = all) =>
	(await listDirectory({ ...filter, ...extra }, scope)).rows.map((r) => r.name);

let zoe: number;
let lea: number;
let client: number;
let supplier: number;

const saveBilling = (id: number, input: BillingInput) =>
	db().$transaction((tx) => writeBilling(tx, id, input));

describe('one directory for the register and the invoicing records', () => {
	beforeAll(async () => {
		zoe = (
			await savePerson(
				person({ firstName: 'Zoé', lastName: 'Farigol', email: 'zoe@exemple.test', city: 'Brest' })
			)
		).id;
		lea = (await savePerson(person({ firstName: 'Léa', lastName: 'Verdugon' }))).id;
		await addManualTitle(zoe, {
			year: 2026,
			nature: 'MEMBERSHIP',
			sourceTitle: 'Carte',
			purchasedAt: '',
			amountCents: 0
		});
		const contact = (name: string, kind: 'CLIENT' | 'SUPPLIER', email = '') =>
			db().contact.create({ data: { name, kind, email } });
		client = (await contact('FARIGOL Zoé', 'CLIENT', 'zoe@exemple.test')).id;
		await contact('Léa Verdugon', 'CLIENT', 'autre@exemple.test');
		supplier = (await contact('Chantier du Large', 'SUPPLIER', 'chantier@exemple.test')).id;
	});

	it('shows both, sorted together, and only the part a person may see', async () => {
		expect(await names()).toEqual([
			'Chantier du Large',
			'Zoé Farigol',
			'FARIGOL Zoé',
			'Léa Verdugon',
			'Léa Verdugon'
		]);
		expect(await names({}, { people: true, partners: false })).toEqual([
			'Zoé Farigol',
			'Léa Verdugon'
		]);
		expect(await names({}, { people: false, partners: true })).toHaveLength(3);
	});

	it('joins the sure ones at once and leaves the others to someone', async () => {
		const list = await createMailingList('Avant', { keys: [`c${client}`], addresses: '' });
		expect(await joinTwins()).toBe(1);
		expect((await getMailingList(list.id)).members).toMatchObject([
			{ personId: zoe, contactId: null }
		]);
		await deleteMailingList(list.id);
		const { sure, doubtful } = await findTwins();
		expect(sure).toEqual([]);
		expect(doubtful).toMatchObject([{ personIds: [lea] }]);
		await joinBilling(lea, doubtful[0]!.contactId);
		expect(await names()).toEqual(['Chantier du Large', 'Zoé Farigol', 'Léa Verdugon']);
		const joined = await db().contact.findUniqueOrThrow({ where: { id: client } });
		// The name of the invoices stays, the next import of sales looks for it
		expect(joined).toMatchObject({ name: 'FARIGOL Zoé', city: 'Brest' });
	});

	it('filters by role and by state, and counts what each view would show', async () => {
		expect(await names({ view: 'fournisseurs' })).toEqual(['Chantier du Large']);
		expect(await names({ view: 'a-jour' })).toEqual(['Zoé Farigol']);
		expect(await names({ view: 'clients' })).toEqual(['Zoé Farigol', 'Léa Verdugon']);
		const { views, total } = await listDirectory({ ...filter, view: 'a-jour' }, all);
		expect(total).toBe(3);
		expect(views.find((v) => v.id === 'clients')?.count).toBe(2);
		expect(
			await names({
				criteria: [{ kind: 'membership', has: true, types: [], years: [], states: [] }]
			})
		).toEqual(['Zoé Farigol']);
	});

	it('keeps one set of coordinates', async () => {
		await savePerson(
			person({ firstName: 'Zoé', lastName: 'Farigol', email: 'zoe2@exemple.test' }),
			zoe
		);
		expect(await db().contact.findUniqueOrThrow({ where: { id: client } })).toMatchObject({
			email: 'zoe2@exemple.test',
			city: ''
		});
	});

	it('tags someone as a supplier, offers them nowhere, and separates the records', async () => {
		await saveBilling(zoe, billing({ supplier: true, name: 'FARIGOL Zoé' }));
		expect(await names({ view: 'fournisseurs' })).toContain('Zoé Farigol');
		await saveBilling(zoe, billing({ client: false, name: 'FARIGOL Zoé' }));
		expect(await db().contact.findUniqueOrThrow({ where: { id: client } })).toMatchObject({
			kind: 'BOTH',
			active: false
		});
		await expect(saveBilling(zoe, billing({ name: 'Chantier du Large' }))).rejects.toThrow(
			/porte déjà ce nom/
		);
		await separateBilling(zoe);
		expect(await names()).toHaveLength(4);
		await joinBilling(zoe, client);
		await expect(joinBilling(lea, client)).rejects.toThrow(/déjà/);
	});

	it('creates a person and their record together, or neither', async () => {
		const max = person({ firstName: 'Max', lastName: 'Brizalec', email: 'max@exemple.test' });
		await expect(
			savePerson(max, undefined, billing({ name: 'Chantier du Large' }))
		).rejects.toThrow();
		expect(await db().person.count({ where: { firstName: 'Max' } })).toBe(0);
		const created = await savePerson(max, undefined, billing({ name: 'Max Brizalec' }));
		expect(
			await db().contact.findFirstOrThrow({ where: { persons: { some: { id: created.id } } } })
		).toMatchObject({ email: 'max@exemple.test', kind: 'CLIENT' });
	});
});

describe('mailing lists chosen by hand', () => {
	let list: number;
	it('takes people, invoicing records and addresses nobody knows', async () => {
		const created = await createMailingList('Bureau', {
			keys: [`p${lea}`, `c${supplier}`, 'x1', 'p'],
			addresses: 'ZOE2@exemple.test\nNoé Dorvel <noe@exemple.test>'
		});
		list = created.id;
		expect(created.added).toBe(4);
		const { members } = await getMailingList(list);
		// A known address follows the record of the person
		expect(members.find((m) => m.personId === zoe)?.email).toBe('zoe2@exemple.test');
		expect(members.map((m) => m.name)).toContain('Noé Dorvel');
		expect(await listMailingLists()).toMatchObject([{ name: 'Bureau', members: 4, addresses: 3 }]);
	});
	it('adds nobody twice and refuses what is not an address', async () => {
		expect(await addToMailingList(list, { keys: [`p${lea}`], addresses: 'noe@exemple.test' })).toBe(
			0
		);
		await expect(addToMailingList(list, { keys: [], addresses: 'Noé' })).rejects.toThrow(/Noé/);
		await expect(addToMailingList(list, { keys: [], addresses: '' })).rejects.toThrow(/au moins/);
		await expect(createMailingList('Bureau', { keys: [], addresses: '' })).rejects.toThrow(
			/déjà ce nom/
		);
	});
	it('reaches all of them from an audience that names the list, and from no other', async () => {
		const inList = { kind: 'group' as const, has: true, groups: [list] };
		expect(await countCriteria([inList])).toEqual({ addresses: 3, withoutAddress: 1 });
		const everyone = (await countCriteria([])).addresses;
		expect(everyone).toBe(await db().person.count({ where: { email: { not: '' } } }));
		// « Not in the list » must not bring in the addresses of the others
		await createMailingList('Autre', { keys: [], addresses: 'seule@exemple.test' });
		const { id } = await saveAudience('Hors bureau', [{ ...inList, has: false }]);
		const { addresses } = await resolveAudiences([id]);
		expect(addresses.map((a) => a.email)).toEqual(['max@exemple.test']);
	});
	it('is the public of a message by itself', async () => {
		const author = await db().user.create({
			data: { email: 'a@exemple.test', name: 'A', passwordHash: 'x', role: 'ADMIN' }
		});
		const campaign = await createCampaign(author.id);
		const { addresses } = await setPublic(campaign.id, [], [list]);
		expect(addresses.map((a) => a.email)).toEqual([
			'chantier@exemple.test',
			'noe@exemple.test',
			'zoe2@exemple.test'
		]);
		expect((await getCampaign(campaign.id)).groupIds).toBe(String(list));
		expect(await db().mailRecipient.count({ where: { campaignId: campaign.id } })).toBe(3);
	});
	it('finds contacts, renames, removes a member', async () => {
		expect((await findContacts('chantier')).map((c) => c.key)).toEqual([`c${supplier}`]);
		expect(await findContacts('c')).toEqual([]);
		await renameMailingList(list, 'Bureau 2026');
		const { members } = await getMailingList(list);
		await removeFromMailingList(list, members[0]!.id);
		expect(await getMailingList(list)).toMatchObject({ name: 'Bureau 2026' });
		expect((await getMailingList(list)).members).toHaveLength(3);
	});
});
