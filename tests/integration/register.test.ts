import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readWorkbook } from '#lib/server/exports/xlsx';
import * as inventory from '#lib/server/services/inventory';
import {
	inventoryWorkbook,
	proposeRegister,
	registerState,
	saveRegister
} from '#lib/server/services/register';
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
	acquisitionDate: '2020-01-01',
	dueDate: '',
	notes: ''
});

const value = (label: string, date: string, amountCents: number): inventory.LineInput => ({
	label,
	family: '',
	date,
	amountCents,
	years: 5,
	accountCode: '2154',
	purchaseId: null,
	transactionId: null,
	investmentItemId: null,
	notes: ''
});

describe('the inventory handed to the accountant', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	let kept: number;
	beforeAll(async () => {
		database = await freshDatabase();
		const created: number[] = [];
		for (const name of ['Coque', 'Voile neuve', 'Moteur'])
			created.push((await inventory.createEquipment(equipment(name))).ids[0]!);
		const [old, recent, scrapped] = created;
		await inventory.saveLine(value('Coque', '2020-01-01', 100000), [old!]);
		await inventory.saveLine(value('Voile neuve', '2025-03-10', 50000), [recent!]);
		await inventory.saveLine(value('Moteur', '2020-01-01', 80000), [scrapped!]);
		await inventory.saveEvent(scrapped!, {
			date: '2025-06-10',
			kind: 'DISPOSAL',
			label: 'Mis au rebut',
			costCents: null,
			purchaseId: null,
			transactionId: null,
			notes: ''
		});
		kept = (await inventory.assetSchedule(2025)).rows.find((row) => row.label === 'Coque')!.id;
	});
	afterAll(() => database.dispose());

	it('proposes a match on date and amount, and keeps the register with its matches', async () => {
		const lines = [
			{
				reference: '445001',
				accountCode: '21500000',
				label: 'COQUE',
				date: '2020-01-01',
				amountCents: 100000
			},
			{
				reference: '445009',
				accountCode: '21500000',
				label: 'Disparu',
				date: '2010-01-01',
				amountCents: 5
			}
		];
		const { proposals } = await proposeRegister(lines);
		expect(proposals.map((one) => [one.line.reference, one.id, one.confidence])).toEqual([
			['445001', kept, 'exact'],
			['445009', null, 'none']
		]);
		await saveRegister(lines.map((line, index) => ({ ...line, assetLineId: index ? null : kept })));
		expect(await registerState()).toEqual({ total: 2, unmatched: 1 });
		expect((await proposeRegister(lines)).proposals[0]).toMatchObject({ id: kept, known: true });
	});

	it('says what was added and what left, with the cabinet’s numbers, and what does not match', async () => {
		const { content, label } = await inventoryWorkbook(2025);
		expect(label).toBe('2025');
		const sheet = (index: number) => readWorkbook(content, index);
		const inventorySheet = sheet(0);
		const byLabel = (rows: string[][]) =>
			Object.fromEntries(rows.slice(1).map((row) => [row[5], row]));
		const all = byLabel(inventorySheet);
		expect(all['Coque']!.slice(0, 2)).toEqual(['445001', 'Inchangé']);
		expect(all['Voile neuve']![1]).toBe('Ajouté dans l’exercice');
		expect(all['Moteur']!.slice(1, 4)).toEqual([
			'Sorti dans l’exercice',
			'10/06/2025',
			'Mis au rebut'
		]);
		expect(
			sheet(1)
				.slice(1)
				.map((row) => row[5])
		).toEqual(['Voile neuve']);
		expect(
			sheet(2)
				.slice(1)
				.map((row) => row[5])
		).toEqual(['Moteur']);
		const checks = sheet(3).slice(1);
		expect(checks.map((row) => [row[0], row[1] || row[3]])).toEqual([
			['Ligne du cabinet sans équivalent dans l’inventaire', '445009'],
			['Valeur de l’inventaire absente du fichier du cabinet', 'Moteur'],
			['Valeur de l’inventaire absente du fichier du cabinet', 'Voile neuve']
		]);
		expect(sheet(4)[1]).toEqual(['Exercice', 'Du 01/01/2025 au 31/12/2025']);
	});
});
