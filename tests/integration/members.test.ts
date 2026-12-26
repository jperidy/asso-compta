import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Criterion, TitleRuleCriterion } from '#lib/domain/mail-audience';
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
const soutien = { 'Soutien|Don de soutien': { nature: 'OTHER' as const } };
const filter = (extra: Partial<PeopleFilter> = {}): PeopleFilter => ({
	q: '',
	criteria: [],
	date: '2026-09-01',
	household: null,
	...extra
});
const title = (
	kind: 'membership' | 'licence',
	extra: Partial<TitleRuleCriterion> = {}
): Criterion => ({ kind, has: true, types: [], years: [], states: [], ...extra });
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
		expect(await db().titleRule.count()).toBe(4);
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
	it('finds people by the types of the imported titles, whatever their year', async () => {
		const types = ['Carte membre annuelle'];
		expect(await names({ criteria: [title('membership', { types, years: ['2026'] })] })).toEqual([
			'Alice MARTIN',
			'Bob MARTIN'
		]);
		expect(await names({ criteria: [title('membership', { types, years: ['2025'] })] })).toEqual(
			[]
		);
	});
	it('finds the clients who are not members of a year: every criterion must hold', async () => {
		const clients = (year: string): Criterion[] => [
			{ kind: 'purchase', has: true, types: [], product: '', years: [year] },
			title('membership', { has: false, years: [year] })
		];
		expect(await names({ criteria: clients('2026') })).toEqual(['Noa MARTIN', 'Sam LEON']);
		expect(await names({ criteria: clients('2025') })).toEqual(['Lou PETIT']);
	});
	it('judges states and relative years on the day asked', async () => {
		const current = [title('membership', { states: ['CURRENT'] })];
		const expired = [title('membership', { states: ['EXPIRED'] })];
		expect(await names({ criteria: current })).toHaveLength(4);
		expect(await names({ criteria: expired, date: '2027-01-02' })).toHaveLength(4);
		expect(await names({ criteria: current, date: '2027-01-02' })).toEqual([]);
		const previous = [title('membership', { years: ['previous'] })];
		expect(await names({ criteria: previous, date: '2027-01-02' })).toHaveLength(4);
		expect(await names({ criteria: previous })).toEqual([]);
	});
	it('finds the people of a group', async () => {
		const sam = await db().person.findFirstOrThrow({ where: { firstName: 'Sam' } });
		const group = await db().mailGroup.create({
			data: { name: 'Bureau', members: { create: { personId: sam.id } } }
		});
		expect(await names({ criteria: [{ kind: 'group', has: true, groups: [group.id] }] })).toEqual([
			'Sam LEON'
		]);
	});
	it('shows the type of the membership behind the state', async () => {
		const { rows } = await listPeople(filter({ q: 'Chloé' }));
		expect(rows[0]!.membershipTypes).toEqual(['Carte membre estival']);
	});
	it('uses the address of who pays when a person has none', async () => {
		const { rows } = await listPeople(filter({ q: 'Noa' }));
		expect(rows[0]!.address).toBe('alice.nouvelle@exemple.test');
	});
	it('counts the licences missing among current members', async () => {
		const { counters } = await listPeople(filter());
		expect(counters['sans-licence']).toBe(4);
	});
	it('narrows the list with a quick filter and leaves the counters as they were', async () => {
		const all = await listPeople(filter());
		const quick = await listPeople(filter({ quick: 'a-jour' }));
		expect(quick.rows).toHaveLength(4);
		expect(quick).toMatchObject({ total: all.total, counters: all.counters });
		expect(await names({ quick: 'expiree' })).toEqual([]);
		expect(await names({ quick: 'expiree', date: '2027-01-02' })).toHaveLength(4);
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
			sourceTitle: '',
			purchasedAt: '',
			amountCents: 0
		});
		expect(await names({ criteria: [title('membership', { years: ['2026'] })] })).toContain(
			'Manon Exemple'
		);
	});
	it('refuses a double and a wrong address', async () => {
		await expect(savePerson(base)).rejects.toThrow(/existe déjà/);
		await expect(
			savePerson({ ...base, lastName: 'Autre', email: 'pas une adresse' })
		).rejects.toThrow(/Adresse e-mail/);
	});
	it('marks a benefactor by hand, together with the membership', async () => {
		await setBenefactor(id, true);
		expect(
			await names({
				criteria: [
					{ kind: 'person', has: true, traits: ['BENEFACTOR'] },
					title('membership', { years: ['2026'] })
				]
			})
		).toEqual(['Manon Exemple']);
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
		expect(
			await names({ criteria: [title('membership', { states: ['CURRENT'] })], date: '2027-02-01' })
		).toHaveLength(4);
		await expect(
			saveValidityRules({ membership: { ...season, endMonth: 13 }, licence: season })
		).rejects.toThrow(/valides/);
	});
});
