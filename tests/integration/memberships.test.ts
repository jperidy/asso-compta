import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import { saveContact } from '#lib/server/services/directory';
import { integrityReport } from '#lib/server/services/integrity';
import {
	currentMembers,
	listMemberships,
	recordMembership
} from '#lib/server/services/memberships';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;
let member: number;

beforeAll(async () => {
	context = await freshDatabase();
	member = (
		await saveContact({
			name: 'Adhérente Exemple',
			kind: 'CLIENT',
			attention: '',
			address: '',
			zipCode: '',
			city: '',
			email: '',
			phone: '',
			siret: '',
			iban: '',
			notes: '',
			defaultCategoryId: null
		})
	).id;
});
afterAll(() => context.dispose());

const fee = {
	periodStart: '2026-01-01',
	periodEnd: '2026-12-31',
	date: '2026-02-01',
	amountCents: 2500,
	method: 'TRANSFER' as const
};

describe('membership fees', () => {
	it('books the fee on 756 and remembers who paid for which period', async () => {
		await recordMembership({ contactId: member, ...fee });
		const lines = await db().journalLine.findMany({ where: { accountCode: '756' } });
		expect(lines.reduce((sum, line) => sum + line.creditCents - line.debitCents, 0)).toBe(2500);
		expect(await listMemberships(2026)).toHaveLength(1);
		expect(await listMemberships(2025)).toHaveLength(0);
		expect((await integrityReport()).errors).toBe(0);
	});

	it('lists members whose period covers a day, once each', async () => {
		await recordMembership({ contactId: member, ...fee, periodStart: '2026-06-01' });
		expect((await currentMembers('2026-07-01')).map((contact) => contact.name)).toEqual([
			'Adhérente Exemple'
		]);
		expect(await currentMembers('2027-07-01')).toEqual([]);
	});

	it('refuses a period that ends before it starts', async () => {
		await expect(
			recordMembership({ contactId: member, ...fee, periodEnd: '2025-12-31' })
		).rejects.toThrow('précède');
	});
});
