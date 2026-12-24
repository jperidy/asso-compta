import { describe, expect, it } from 'vitest';
import {
	parseOuiresaClients,
	parseOuiresaOrders,
	parseOuiresaTitles,
	planImport,
	type PlanInput
} from '#lib/domain/members-import';
import { ouiresaClassRules, personKey } from '#lib/domain/members';
import { parseFillerWords } from '#lib/domain/mail-address';
import { clientsCsv, ordersCsv, titlesCsv } from '../fixtures/members';

const empty = {
	personKeys: new Set<string>(),
	titleKeys: new Set<string>(),
	orderKeys: new Set<string>()
};
const input = (extra: Partial<PlanInput> = {}): PlanInput => ({
	clients: parseOuiresaClients(clientsCsv),
	titles: parseOuiresaTitles(titlesCsv),
	orders: parseOuiresaOrders(ordersCsv),
	existing: empty,
	rules: ouiresaClassRules,
	decisions: {},
	fillerWords: parseFillerWords('test, xxx'),
	...extra
});

describe('reading the exports', () => {
	it('reads clients, with a structure and an empty line excluded', () => {
		const { records, excluded } = parseOuiresaClients(clientsCsv);
		expect(records).toHaveLength(6);
		expect(records[0]).toMatchObject({
			lastName: 'MARTIN',
			birthDate: '1980-05-01',
			city: 'Roscoff'
		});
		expect(records[5]).toMatchObject({ kind: 'ORGANISATION', organisationName: 'Ecole du Port' });
		expect(records[5]!.note).toContain('Référent');
		expect(excluded).toEqual([]);
	});
	it('reads the titles with their dates and drops the total', () => {
		const { records, excluded } = parseOuiresaTitles(titlesCsv);
		expect(records).toHaveLength(6);
		expect(records[0]).toMatchObject({
			year: 2026,
			birthDate: '1980-05-01',
			amountCents: 3000,
			purchasedAt: '2026-01-12'
		});
		expect(excluded).toEqual([{ line: 8, reason: 'Ligne de total.' }]);
	});
	it('reads the orders with client and participant', () => {
		const { records } = parseOuiresaOrders(ordersCsv);
		expect(records).toHaveLength(4);
		expect(records[1]!.participant).toMatchObject({ firstName: 'Noa', birthDate: '2012-07-20' });
		expect(records[0]!.participant).toBeNull();
	});
	it('refuses a file whose columns changed, naming them', () => {
		expect(() => parseOuiresaTitles('Nom;Email\r\nA;b')).toThrow(/Année/);
		expect(() => parseOuiresaClients('x;y\r\n1;2')).toThrow(/liste des clients/);
	});
});

describe('the plan', () => {
	const plan = planImport(input());

	it('joins titles to people by name and birth date whatever the order of the name', () => {
		const bob = personKey('MARTIN Bob', '1978-02-11');
		expect(plan.titles.filter((t) => t.personKey === bob)).toHaveLength(1);
		expect(plan.titles.find((t) => t.number === 'T-3')!.personKey).toBe(
			personKey('MARTIN Noa', '2012-07-20')
		);
	});
	it('classifies the titles by the rules and lists those no rule knows', () => {
		expect(plan.titles.find((t) => t.number === 'T-1')).toMatchObject({
			nature: 'MEMBERSHIP',
			category: 'ANNUAL'
		});
		expect(plan.titles.find((t) => t.number === 'T-3')).toMatchObject({
			nature: 'LICENCE',
			category: null
		});
		expect(plan.toClassify).toEqual([{ type: 'Soutien', title: 'Don de soutien', count: 1 }]);
		expect(plan.titles.find((t) => t.number === 'T-6')).toBeUndefined();
	});
	it('takes the answers given to the titles to classify', () => {
		const answered = planImport(
			input({ decisions: { 'Soutien|Don de soutien': { nature: 'OTHER', category: null } } })
		);
		expect(answered.toClassify).toEqual([]);
		expect(answered.titles.find((t) => t.number === 'T-6')!.nature).toBe('OTHER');
	});
	it('creates a person from a title nobody matches, and says so', () => {
		const zoe = plan.persons.find((p) => p.data.lastName === 'INCONNUE');
		expect(zoe?.isNew).toBe(true);
		expect(plan.toCheck.some((c) => c.reason.includes('Aucun client'))).toBe(true);
	});
	it('flags filler addresses, missing birth dates and shared addresses without losing anyone', () => {
		const reasons = plan.toCheck.map((c) => c.reason).join('\n');
		expect(reasons).toMatch(/remplissage/);
		expect(reasons).toMatch(/Date de naissance manquante/);
		expect(plan.persons.filter((p) => p.data.email === 'famille@exemple.test')).toHaveLength(2);
		expect(plan.toCheck.some((c) => c.where.includes('famille@'))).toBe(false);
	});
	it('links a participant to the client who pays, and leaves out the membership lines of orders', () => {
		const noa = plan.persons.find((p) => p.data.firstName === 'Noa')!;
		expect(noa.payerKey).toBe(personKey('MARTIN Alice', '1980-05-01'));
		expect(plan.orders.map((o) => o.reference).sort()).toEqual(['C-10', 'C-11', 'C-13']);
		expect(plan.orders.find((o) => o.reference === 'C-11')!.personKey).toBe(
			personKey('MARTIN Noa', '2012-07-20')
		);
		expect(plan.orders.find((o) => o.reference === 'C-10')!.year).toBe(2026);
		expect(plan.orders.find((o) => o.reference === 'C-13')!.year).toBe(2025);
	});
	it('counts people per year and category', () => {
		expect(plan.byCategory).toEqual([
			{ year: 2026, category: 'ANNUAL', people: 2 },
			{ year: 2026, category: 'SEASONAL', people: 2 }
		]);
	});
	it('marks what exists already as not new, so that a second import writes nothing', () => {
		const first = plan;
		const again = planImport(
			input({
				existing: {
					personKeys: new Set(first.persons.map((p) => p.key)),
					titleKeys: new Set(first.titles.map((t) => `${t.personKey}#${t.dedupeKey}`)),
					orderKeys: new Set(
						first.orders.map((o) => `${o.personKey}#${o.reference}#${o.productName}`)
					)
				}
			})
		);
		expect(again.persons.every((p) => !p.isNew)).toBe(true);
		expect(again.titles.every((t) => !t.isNew)).toBe(true);
		expect(again.orders.every((o) => !o.isNew)).toBe(true);
	});
	it('works with one file alone', () => {
		const titlesOnly = planImport(input({ clients: undefined, orders: undefined }));
		expect(titlesOnly.titles.length).toBeGreaterThan(0);
		expect(titlesOnly.orders).toEqual([]);
	});
});
