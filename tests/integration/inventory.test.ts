import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	equipmentColumns,
	readEquipmentCsv,
	readValueCsv,
	valueColumns
} from '#lib/domain/inventory';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import * as inventory from '#lib/server/services/inventory';
import { cancelPurchase, createPurchase } from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

const equipment = (name: string): inventory.EquipmentInput => ({
	name,
	family: 'Voile',
	quantity: 1,
	state: 'IN_SERVICE',
	serialNumber: '',
	location: '',
	acquisitionDate: '2026-01-01',
	dueDate: '',
	notes: ''
});

const value = (amountCents: number, purchaseId: number | null = null): inventory.LineInput => ({
	label: 'Achat',
	family: 'Voile',
	date: '2026-01-01',
	amountCents,
	years: 5,
	accountCode: '2154',
	purchaseId,
	transactionId: null,
	investmentItemId: null,
	notes: ''
});

describe('inventory', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	let purchaseId: number;

	beforeAll(async () => {
		database = await freshDatabase();
		const assets = await category('Immobilisation : matériel et machines');
		const purchase = await createPurchase({
			contactId: null,
			claimantName: 'Camille',
			label: 'Deux coques',
			supplierRef: '',
			invoiceDate: '2026-01-01',
			dueDate: null,
			amountCents: 100_001,
			categoryId: assets.id,
			needsReview: false
		});
		purchaseId = purchase.id;
	});
	afterAll(() => database.dispose());

	it('shares one purchase between several records', async () => {
		expect(await inventory.pendingPurchases()).toHaveLength(1);
		const {
			ids: [first, second]
		} = await inventory.createEquipment(equipment('Coque'), {
			count: 2,
			value: value(100_001, purchaseId)
		});
		expect(await inventory.pendingPurchases()).toHaveLength(0);
		const list = await inventory.listEquipment('2026-06-01');
		expect(list.map((item) => item.name)).toEqual(['Coque n° 1/2', 'Coque n° 2/2']);
		expect(list.map((item) => item.reference)).toEqual(['M-0001', 'M-0002']);
		expect(list.map((item) => item.valueCents)).toEqual([50_001, 50_000]);
		expect(list.map((item) => item.netCents)).toEqual([40_001, 40_000]);
		expect((await inventory.getEquipment(first!))!.lines[0]).toMatchObject({ sharedBy: 2 });
		expect((await inventory.purchaseLinks(purchaseId)).lines[0]!.shares).toHaveLength(2);
		expect(second).toBeGreaterThan(first!);
	});

	it('keeps a journal, and a record with a history is not deleted', async () => {
		const {
			ids: [id]
		} = await inventory.createEquipment(equipment('Semi-rigide'));
		await inventory.saveEvent(id!, {
			date: '2026-03-01',
			kind: 'DISPOSAL',
			label: 'Vendu',
			costCents: null,
			purchaseId: null,
			transactionId: null,
			notes: ''
		});
		expect((await inventory.getEquipment(id!))!.state).toBe('DISPOSED');
		await expect(inventory.deleteEquipment(id!)).rejects.toThrow('Sorti du parc');
		const {
			ids: [mistake]
		} = await inventory.createEquipment(equipment('Erreur'), { value: value(500) });
		await inventory.deleteEquipment(mistake!);
		expect(await db().assetLine.count({ where: { shares: { none: {} } } })).toBe(1);
	});

	it('reports what is due', async () => {
		await inventory.createEquipment({ ...equipment('Radeau'), dueDate: '2026-07-01' });
		expect((await inventory.dueEquipment('2026-06-01')).map((e) => e.name)).toEqual(['Radeau']);
		expect(await inventory.dueEquipment('2026-01-01')).toEqual([]);
	});

	it('refuses a cancelled purchase for a new value only', async () => {
		const line = await db().assetLine.findFirstOrThrow({ where: { purchaseId } });
		await cancelPurchase(purchaseId);
		await inventory.saveLine({ ...value(100_001, purchaseId), label: 'Corrigé' }, [], line.id);
		await expect(inventory.saveLine(value(1, purchaseId), [])).rejects.toThrow('annulée');
		await expect(inventory.saveLine(value(1), [999_999])).rejects.toThrow('n’existe plus');
	});

	it('finds invoices of past years among bank debits, and links them', async () => {
		const account = await db().bankAccount.create({
			data: {
				bankId: '1',
				branchId: '1',
				number: '0001',
				name: 'Courant',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2026-01-01',
				knownSince: '2022-01-01'
			}
		});
		const operation = (fitid: string, date: string, amountCents: number, label: string) =>
			db().bankTransaction.create({
				data: { accountId: account.id, fitid, date, amountCents, label, archived: true }
			});
		const debit = await operation('1', '2022-04-02', -125_000, 'VIR CHANTIER DU PORT');
		const credit = await operation('2', '2022-04-03', 125_000, 'VIR CHANTIER DU PORT');
		await operation('3', '2023-05-01', -900, 'PRLV CHANTIER');

		const found = await inventory.searchInvoices({ query: 'chantier 1 250' });
		expect(found.results.map((r) => r.transactionId)).toEqual([debit.id]);
		expect(found.years).toContain(2022);
		const sorted = await inventory.searchInvoices({ query: 'chantier', amountCents: 125_000 });
		expect(sorted.results[0]!.transactionId).toBe(debit.id);

		const lineId = await inventory.saveLine(value(125_000), []);
		const target = { kind: 'valeur' as const, id: lineId };
		await expect(
			inventory.attachInvoice(target, { purchaseId: null, transactionId: credit.id })
		).rejects.toThrow('débit');
		await inventory.attachInvoice(target, { purchaseId: null, transactionId: debit.id });
		const again = await inventory.searchInvoices({ year: 2022 });
		expect(again.results[0]!.usedBy).toEqual(['Achat']);
		await inventory.deleteLine(lineId);
	});

	it('imports once, and all or nothing', async () => {
		const items = readEquipmentCsv(
			`${equipmentColumns.join(';')}\nEQ-1;Optimist;Optimist;1;En service;;;01/05/2024;;`
		);
		const header = valueColumns.join(';');
		const wrong = readValueCsv(`${header}\nV-1;Coque;;01/05/2024;900;5;;EQ-9;`);
		await expect(inventory.importInventory(items, wrong)).rejects.toThrow('EQ-9');
		expect(await db().equipment.count({ where: { reference: 'EQ-1' } })).toBe(0);
		const values = readValueCsv(`${header}\nV-1;Coque;;01/05/2024;900;5;;EQ-1;`);
		expect(await inventory.importInventory(items, values)).toEqual({
			equipment: 1,
			values: 1,
			skipped: 0
		});
		expect(await inventory.importInventory(items, values)).toEqual({
			equipment: 0,
			values: 0,
			skipped: 2
		});
		const schedule = await inventory.assetSchedule(2024);
		expect(schedule.rows.map((row) => row.reference)).toEqual(['V-1']);
	});

	it('holds one photo apart from the documents', async () => {
		const {
			ids: [id]
		} = await inventory.createEquipment(equipment('Photographié'));
		const image = (name: string) => new File([new Uint8Array([255, 216, 255])], name);
		await attach({ equipmentId: id! }, new File(['%PDF-1.4'], 'notice.pdf'));
		await inventory.setPhoto(id!, image('avant.jpg'));
		await inventory.setPhoto(id!, image('apres.jpg'));
		const record = (await inventory.getEquipment(id!))!;
		expect(record.photo?.fileName).toBe('apres.jpg');
		expect(record.documents.map((file) => file.fileName)).toEqual(['notice.pdf']);
		await expect(inventory.setPhoto(id!, new File(['%PDF-1.4'], 'x.pdf'))).rejects.toThrow('photo');
		await inventory.removePhoto(id!);
		expect((await inventory.getEquipment(id!))!.photo).toBeNull();
	});

	it('keeps records, values and documents through a backup', async () => {
		const item = await db().equipment.findUniqueOrThrow({ where: { reference: 'EQ-1' } });
		await attach({ equipmentId: item.id }, new File(['%PDF-1.4'], 'fiche.pdf'));
		const count = async () => [
			await db().equipment.count(),
			await db().assetLine.count(),
			await db().assetShare.count(),
			await db().equipmentEvent.count(),
			await db().attachment.count()
		];
		const before = await count();
		const name = await createBackup();
		await db().assetShare.deleteMany();
		await db().assetLine.deleteMany();
		await restoreBackup(await readBackup(name));
		expect(await count()).toEqual(before);
	});
});
