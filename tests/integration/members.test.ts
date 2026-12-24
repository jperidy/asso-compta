import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import {
	addManualTitle,
	applyImport,
	gatherHousehold,
	getPerson,
	leaveHousehold,
	listPeople,
	previewImport,
	saveValidityRules,
	savePerson,
	setBenefactor,
	validityRules,
	removeManualTitle,
	type PeopleFilter,
	type PersonInput
} from '#lib/server/services/members';
import { unsubscribeByKey } from '#lib/server/services/mail-address';
import { clientsCsv, ordersCsv, titlesCsv } from '../fixtures/members';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const files = { clients: clientsCsv, titles: titlesCsv, orders: ordersCsv };
const soutien = { 'Soutien|Don de soutien': { nature: 'OTHER' as const, category: null } };
const filter = (extra: Partial<PeopleFilter> = {}): PeopleFilter => ({
	q: '',
	year: null,
	category: '',
	membership: '',
	licence: '',
	date: '2026-09-01',
	household: null,
	...extra
});
const names = async (extra: Partial<PeopleFilter>) =>
	(await listPeople(filter(extra))).rows
		.map((r) => `${r.person.firstName} ${r.person.lastName}`.trim())
		.sort();

describe('import of the exports of the booking tool', () => {
	it('shows what it would do and writes nothing', async () => {
		const { plan } = await previewImport(files);
		expect(plan.toClassify).toHaveLength(1);
		expect(await db().person.count()).toBe(0);
	});

	it('refuses to apply while a title is unknown', async () => {
		await expect(applyImport(files, {}, ['a.csv'])).rejects.toThrow(/Classez/);
	});

	it('writes people, titles and purchases once, and keeps the rules it used', async () => {
		const summary = await applyImport(files, soutien, [
			'clients.csv',
			'titres.csv',
			'commandes.csv'
		]);
		expect(summary).toMatchObject({ persons: 8, titles: 6, orders: 3, updated: 0 });
		expect(await db().titleRule.count()).toBe(5);
		const noa = await db().person.findFirstOrThrow({
			where: { firstName: 'Noa' },
			include: { payer: true }
		});
		expect(noa.payer?.firstName).toBe('Alice');
	});

	it('does not duplicate anything at the second import', async () => {
		const summary = await applyImport(files, {}, ['again.csv']);
		expect(summary).toEqual({ persons: 0, updated: 0, titles: 0, orders: 0 });
		expect(await db().person.count()).toBe(8);
		expect(await db().subscription.count()).toBe(6);
	});

	it('never overwrites a hand correction nor touches an unsubscription', async () => {
		const alice = await db().person.findFirstOrThrow({ where: { firstName: 'Alice' } });
		await savePerson(
			{
				...(alice as unknown as PersonInput),
				email: 'alice.nouvelle@exemple.test',
				city: 'Morlaix'
			},
			alice.id
		);
		const address = await db().mailAddress.findUniqueOrThrow({
			where: { email: 'alice.nouvelle@exemple.test' }
		});
		await unsubscribeByKey(address.key);
		await applyImport(files, {}, ['third.csv']);
		const after = await db().person.findUniqueOrThrow({ where: { id: alice.id } });
		expect(after.email).toBe('alice.nouvelle@exemple.test');
		expect(after.city).toBe('Morlaix');
		expect(
			(await db().mailAddress.findUniqueOrThrow({ where: { email: address.email } })).status
		).toBe('UNSUBSCRIBED');
	});
});

describe('who is where', () => {
	it('finds the members of a year by category, annual before seasonal', async () => {
		expect(await names({ year: 2026, category: 'ANNUAL' })).toEqual(['Alice MARTIN', 'Bob MARTIN']);
		expect(await names({ year: 2026, category: 'SEASONAL' })).toEqual([
			'Chloé DURAND',
			'Zoé INCONNUE'
		]);
	});
	it('lists the clients who are not members of a year, by their orders', async () => {
		expect(await names({ year: 2026, category: 'NON_MEMBER' })).toEqual(['Noa MARTIN', 'Sam LEON']);
		expect(await names({ year: 2025, category: 'NON_MEMBER' })).toEqual(['Lou PETIT']);
	});
	it('tells expired from current on a day', async () => {
		expect(await names({ membership: 'CURRENT', date: '2026-09-01' })).toHaveLength(4);
		expect(await names({ membership: 'EXPIRED', date: '2027-01-02' })).toHaveLength(4);
		expect(await names({ membership: 'CURRENT', date: '2027-01-02' })).toEqual([]);
	});
	it('uses the address of who pays when a person has none', async () => {
		const { rows } = await listPeople(filter({ q: 'Noa' }));
		expect(rows[0]!.address).toBe('alice.nouvelle@exemple.test');
	});
	it('counts the licences missing among navigating members', async () => {
		const { counters } = await listPeople(filter({ year: 2026 }));
		expect(counters.licenceMissing).toBe(4);
	});
});

describe('entering and correcting by hand', () => {
	const base: PersonInput = {
		kind: 'INDIVIDUAL',
		organisationType: '',
		organisationName: '',
		lastName: 'Exemple',
		firstName: 'Manon',
		birthDate: '1990-04-02',
		email: 'manon@exemple.test',
		mobile: '',
		phone: '',
		address: '',
		zipCode: '',
		city: '',
		country: '',
		passportNumber: '',
		note: ''
	};
	let id: number;

	it('creates a person who counts like an imported one', async () => {
		id = (await savePerson(base)).id;
		await addManualTitle(id, {
			year: 2026,
			nature: 'MEMBERSHIP',
			category: 'ANNUAL',
			sourceTitle: '',
			purchasedAt: '',
			amountCents: 0
		});
		expect(await names({ year: 2026, category: 'ANNUAL' })).toContain('Manon Exemple');
	});
	it('refuses a double and a membership without category', async () => {
		await expect(savePerson(base)).rejects.toThrow(/existe déjà/);
		await expect(
			addManualTitle(id, {
				year: 2026,
				nature: 'MEMBERSHIP',
				category: null,
				sourceTitle: '',
				purchasedAt: '',
				amountCents: 0
			})
		).rejects.toThrow(/catégorie/);
		await expect(
			savePerson({ ...base, lastName: 'Autre', email: 'pas une adresse' })
		).rejects.toThrow(/Adresse e-mail/);
	});
	it('marks a benefactor by hand, together with the membership', async () => {
		await setBenefactor(id, true);
		expect((await listPeople(filter({ year: 2026, category: 'BENEFACTOR' }))).rows).toHaveLength(1);
		expect(
			(await listPeople(filter({ year: 2026, category: 'ANNUAL' }))).rows.some(
				(r) => r.person.id === id
			)
		).toBe(true);
	});
	it('removes a title typed by hand, never an imported one', async () => {
		const detail = await getPerson(id);
		await removeManualTitle(detail.person.titles[0]!.id);
		const imported = await db().subscription.findFirstOrThrow({ where: { manual: false } });
		await expect(removeManualTitle(imported.id)).rejects.toThrow(/import/);
	});
	it('gathers people in a household and lets them leave', async () => {
		const alice = await db().person.findFirstOrThrow({ where: { firstName: 'Alice' } });
		const bob = await db().person.findFirstOrThrow({ where: { firstName: 'Bob' } });
		const household = await gatherHousehold([alice.id, bob.id], 'Famille Martin');
		expect(await names({ household })).toEqual(['Alice MARTIN', 'Bob MARTIN']);
		await leaveHousehold(alice.id);
		await leaveHousehold(bob.id);
		expect(await db().household.count()).toBe(0);
	});
});

describe('the validity rule', () => {
	it('is saved and changes every state without a new import', async () => {
		const season = {
			startMonth: 9,
			startDay: 1,
			endMonth: 8,
			endDay: 31,
			endNextYear: true,
			graceDays: 0
		};
		await saveValidityRules({ membership: season, licence: (await validityRules()).licence });
		expect(await names({ membership: 'CURRENT', date: '2027-02-01' })).toHaveLength(4);
		await expect(
			saveValidityRules({ membership: { ...season, endMonth: 13 }, licence: season })
		).rejects.toThrow(/valides/);
	});
});
