import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cashControls } from '#lib/server/services/cash';
import { recordPendingCash } from '#lib/server/services/operations';
import { cashAlertDays, setCashAlertDays } from '#lib/server/organization';
import { freshDatabase } from './setup';

let context: Awaited<ReturnType<typeof freshDatabase>>;

beforeAll(async () => {
	context = await freshDatabase();
});
afterAll(() => context.dispose());

const pending = (date: string, label: string, direction: 'in' | 'out') =>
	recordPendingCash({ date, label, amountCents: 1000, method: 'CASH' }, direction);

describe('cash controls', () => {
	it('lists the movements waiting for a reason and flags the old ones', async () => {
		await pending('2027-03-01', 'Espèces d’un parent', 'in');
		await pending('2027-03-12', 'Achat de colle', 'out');
		const controls = await cashControls('2027-03-15');
		expect(controls.days).toBe(10);
		expect(controls.entries.map((row) => [row.label, row.late])).toEqual([
			['Espèces d’un parent', true]
		]);
		expect(controls.exits.map((row) => [row.label, row.late])).toEqual([['Achat de colle', false]]);
		expect(controls.late).toBe(1);
	});

	it('ignores what happened after the closing date', async () => {
		const controls = await cashControls('2027-03-15', '2027-03-05');
		expect(controls.entries).toHaveLength(1);
		expect(controls.exits).toHaveLength(0);
	});

	it('follows the delay chosen in the settings', async () => {
		await setCashAlertDays(2);
		expect(await cashAlertDays()).toBe(2);
		expect((await cashControls('2027-03-15')).late).toBe(2);
	});

	it('refuses a delay that makes no sense', async () => {
		await expect(setCashAlertDays(0)).rejects.toThrow('entre 1 et 365');
		await expect(setCashAlertDays(1.5)).rejects.toThrow('entre 1 et 365');
	});
});
