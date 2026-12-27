import { describe, expect, it } from 'vitest';
import { nameKey } from '#lib/domain/contact-names';
import { kindFrom, offeredIn, usesOf } from '#lib/domain/contact-roles';
import { inView, isDirectoryView, pairTwins, type DirectoryFacts } from '#lib/domain/directory';
import { parseAddresses } from '#lib/domain/mail-address';

const person = (id: number, name: string, email = '') => ({ id, nameKey: nameKey(name), email });

describe('records that are the same person', () => {
	it('is sure with the same name, however written, and the same address', () => {
		expect(
			pairTwins(
				[person(1, 'Zoé Farigol', 'zoe@exemple.test')],
				[person(7, 'FARIGOL Zoe', 'zoe@exemple.test')]
			)
		).toEqual({ sure: [{ contactId: 7, personId: 1 }], doubtful: [] });
	});
	it('asks when only the name is the same, and offers every homonym', () => {
		const people = [person(1, 'Zoé Farigol', 'a@exemple.test'), person(2, 'Zoé Farigol')];
		expect(pairTwins(people, [person(7, 'Zoé Farigol', 'b@exemple.test')])).toEqual({
			sure: [],
			doubtful: [{ contactId: 7, personIds: [1, 2] }]
		});
	});
	it('never decides between two people who share a name and an address', () => {
		const people = [1, 2].map((id) => person(id, 'Zoé Farigol', 'f@exemple.test'));
		expect(pairTwins(people, [person(7, 'Zoé Farigol', 'f@exemple.test')]).sure).toEqual([]);
	});
	it('gives one record at most to a person, and pairs no nameless one', () => {
		const contacts = [
			person(7, 'Zoé Farigol', 'z@exemple.test'),
			person(8, 'Farigol Zoé', 'z@exemple.test'),
			person(9, '')
		];
		expect(
			pairTwins([person(1, 'Zoé Farigol', 'z@exemple.test'), person(2, '')], contacts)
		).toEqual({ sure: [{ contactId: 7, personId: 1 }], doubtful: [] });
	});
});

describe('uses of a contact', () => {
	it('turns two boxes into a kind and back', () => {
		for (const uses of [
			{ supplier: true, client: false },
			{ supplier: false, client: true },
			{ supplier: true, client: true }
		])
			expect(usesOf(kindFrom(uses))).toEqual(uses);
	});
	it('keeps the former kind of a contact offered nowhere', () => {
		const none = kindFrom({ supplier: false, client: false }, 'SUPPLIER');
		expect(none).toEqual({ kind: 'SUPPLIER', active: false });
		expect(usesOf(none)).toEqual({ supplier: false, client: false });
		expect(offeredIn(none)).toBe('aucune liste');
	});
});

describe('views of the directory', () => {
	const facts: DirectoryFacts = {
		membership: 'CURRENT',
		licence: 'NONE',
		benefactor: false,
		roles: ['Client', 'Prêteur']
	};
	it('reads the states and the roles', () => {
		expect(inView('a-jour', facts)).toBe(true);
		expect(inView('sans-licence', facts)).toBe(true);
		expect(inView('sans-licence', { ...facts, licence: 'UPCOMING' })).toBe(false);
		expect(inView('fournisseurs', facts)).toBe(false);
		expect(inView('financeurs', facts)).toBe(true);
		expect(isDirectoryView('toString')).toBe(false);
	});
});

describe('addresses typed by hand', () => {
	it('reads what a mail program copies, once each', () => {
		expect(
			parseAddresses('a@exemple.fr\n"Zoé Farigol" <Zoe@Exemple.fr>; a@exemple.fr,\n\nb@exemple.fr')
		).toEqual({
			addresses: [
				{ email: 'a@exemple.fr', name: '' },
				{ email: 'zoe@exemple.fr', name: 'Zoé Farigol' },
				{ email: 'b@exemple.fr', name: '' }
			],
			invalid: []
		});
	});
	it('tells which entries are not addresses', () => {
		expect(parseAddresses('Zoé, a@exemple.fr').invalid).toEqual(['Zoé']);
	});
});
