import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db';
import * as inventory from '#lib/server/services/inventory';
import { freshDatabase } from './setup';

const equipment = (name: string): inventory.EquipmentInput => ({
	name,
	kind: '',
	categoryId: null,
	fleetId: null,
	quantity: 1,
	state: 'IN_SERVICE',
	serialNumber: '',
	location: '',
	acquisitionDate: '',
	dueDate: '',
	notes: ''
});

const entry: inventory.EventInput = {
	date: '2026-03-01',
	kind: 'CHECK',
	label: 'Contrôle',
	costCents: null,
	purchaseId: null,
	transactionId: null,
	notes: ''
};

describe('equipment reports and public code', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	let ids: number[];

	beforeAll(async () => {
		database = await freshDatabase();
		ids = (await inventory.createEquipment(equipment(''), { count: 2 })).ids;
	});
	afterAll(() => database.dispose());

	it('names a record after its identification number when no name is given', async () => {
		const list = await inventory.listEquipment('2026-06-01');
		expect(list.map((item) => item.name)).toEqual(['M-0001', 'M-0002']);
		await inventory.updateEquipment(ids[0]!, { ...equipment('Le Pen Duick') });
		expect((await inventory.getEquipment(ids[0]!))?.name).toBe('Le Pen Duick');
		await inventory.updateEquipment(ids[0]!, equipment(''));
		expect((await inventory.getEquipment(ids[0]!))?.name).toBe('M-0001');
	});

	it('gives each record a stable code that shows only restricted information', async () => {
		const first = await inventory.publicCodes(ids);
		const again = await inventory.publicCodes(ids);
		expect(first.get(ids[0]!)).toMatch(/^[\w-]{8}$/);
		expect(first.get(ids[0]!)).not.toBe(first.get(ids[1]!));
		expect(again.get(ids[0]!)).toBe(first.get(ids[0]!));
		const shown = await inventory.publicEquipment(first.get(ids[0]!)!);
		expect(Object.keys(shown!).sort()).toEqual(['group', 'id', 'name', 'reference', 'state']);
		expect(await inventory.publicEquipment('nope')).toBeNull();
		expect(await inventory.publicEquipment('AAAAAAAA')).toBeNull();
	});

	it('lets a report wait, leaves when closed', async () => {
		await inventory.reportProblem(ids[0]!, 'Goupille à changer', 'Alex');
		await inventory.reportProblem(ids[0]!, 'Goupille à changer', 'Alex');
		await inventory.reportProblem(ids[1]!, 'Voile déchirée', '');
		expect(await inventory.countOpenReports()).toBe(2);
		expect((await inventory.getEquipment(ids[0]!))?.reports).toHaveLength(1);
		const [report] = await inventory.openReports();
		await inventory.closeReport(report!.id, 'HANDLED');
		await inventory.closeReport(report!.id, 'DISMISSED');
		const closed = await db().equipmentReport.findUniqueOrThrow({ where: { id: report!.id } });
		expect(closed.state).toBe('HANDLED');
		expect(await inventory.countOpenReports()).toBe(1);
	});

	it('refuses a flood of different reports on one record', async () => {
		for (let n = 0; n < 9; n++) await inventory.reportProblem(ids[1]!, `Problème ${n}`, '');
		await expect(inventory.reportProblem(ids[1]!, 'Encore un', '')).rejects.toThrow(/déjà/);
	});

	it('writes the same journal line on several records, but not a cost', async () => {
		const created = await inventory.addEvents(ids, entry);
		expect(created).toHaveLength(2);
		await expect(inventory.addEvents(ids, { ...entry, costCents: 500 })).rejects.toThrow(
			/un seul matériel/
		);
		await expect(inventory.addEvents([], entry)).rejects.toThrow(/Cochez/);
		const [one] = await inventory.addEvents([ids[0]!], { ...entry, costCents: 500 });
		expect(one).toBeGreaterThan(0);
	});
});
