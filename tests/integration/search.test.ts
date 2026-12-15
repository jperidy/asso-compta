import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { searchAll } from '#lib/server/services/search';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
	await db().contact.create({
		data: { name: 'Voilerie Exemple', kind: 'SUPPLIER', email: 'contact@voilerie.example' }
	});
	await db().equipment.create({ data: { reference: 'MAT-1', name: 'Voile d’avant n° 3' } });
});
afterAll(() => context.dispose());

describe('global search', () => {
	it('asks for two letters at least', async () => {
		expect(await searchAll('v', 'administration:write,partenaires:write')).toEqual([]);
	});

	it('looks only where the person may open', async () => {
		const all = await searchAll('voile', 'partenaires:read,materiel:read');
		expect(all.map((group) => group.title)).toEqual(['Contacts', 'Matériel']);
		const contactsOnly = await searchAll('voile', 'partenaires:read');
		expect(contactsOnly.map((group) => group.title)).toEqual(['Contacts']);
		expect(await searchAll('voile', 'depenses:read')).toEqual([]);
	});

	it('finds equipment by its serial number or reference', async () => {
		const [group] = await searchAll('MAT-1', 'materiel:limited');
		expect(group?.items[0]?.label).toBe('Voile d’avant n° 3');
	});
});
