import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	equipmentColumns,
	readEquipmentCsv,
	readValueCsv,
	valueColumns
} from '#lib/domain/inventory';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { assemblyPage } from '#lib/server/inventory-groups';
import { db } from '#lib/server/db';
import { attach } from '#lib/server/services/attachments';
import * as inventory from '#lib/server/services/inventory';
import { cancelPurchase, createPurchase } from '#lib/server/services/purchases';
import { category, freshDatabase } from './setup';

const equipment = (name: string): inventory.EquipmentInput => ({
	name,
	kind: '',
	categoryId: null,
	fleetId: null,
	quantity: 1,
	state: 'IN_SERVICE',
	serialNumber: '',
	location: '',
	acquisitionDate: '2026-01-01',
	dueDate: '',
	notes: ''
});

const nowhere = { parentId: null, categoryId: null, fleetId: null };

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
		const assets = await category('Immobilisation : bateaux, moteurs et matériel nautique');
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
		expect((await inventory.upcomingOperations('2026-06-01')).map((o) => o.equipment)).toEqual([
			'Radeau'
		]);
		expect(await inventory.upcomingOperations('2026-01-01')).toEqual([]);
	});

	it('plans a maintenance, announces it, then writes it in the journal', async () => {
		const {
			ids: [first, second]
		} = await inventory.createEquipment(equipment('Moteur hors-bord'), { count: 2 });
		const plan = { date: '2027-03-10', kind: 'MAINTENANCE', label: 'Révision', notes: '' } as const;
		await expect(inventory.planMaintenance(plan, [], '2027-03-01')).rejects.toThrow('au moins');
		await expect(inventory.planMaintenance(plan, [first!], '2027-03-11')).rejects.toThrow(
			'aujourd’hui'
		);
		await inventory.planMaintenance(plan, [first!, second!], '2027-03-01');

		const announced = async (now: string) =>
			(await inventory.upcomingOperations(now)).filter((each) => each.label === 'Révision');
		expect(await announced('2027-01-01')).toEqual([]);
		expect(await announced('2027-03-01')).toHaveLength(2);
		expect(await announced('2027-04-01')).toHaveLength(2);
		const listed = await inventory.listEquipment('2027-03-20');
		expect(listed.find((item) => item.id === first)!.todo).toEqual({ late: 1, soon: 0 });

		const event = (await inventory.getEquipment(first!))!.events[0]!;
		const done = {
			date: '2027-03-12',
			costCents: 9000,
			notes: '',
			purchaseId: null,
			transactionId: null
		};
		expect(await inventory.plannedTogether(event.id)).toHaveLength(1);
		expect(
			await inventory.completeMaintenance(first!, event.id, done, {
				together: true,
				now: '2027-03-12'
			})
		).toBe(2);
		expect(await announced('2027-03-01')).toEqual([]);
		const costs = await Promise.all(
			[first!, second!].map(async (id) => (await inventory.getEquipment(id))!.events[0]!)
		);
		expect(costs.map((each) => [each.planned, each.date, each.costCents])).toEqual([
			[false, '2027-03-12', 9000],
			[false, '2027-03-12', null]
		]);
		await expect(
			inventory.completeMaintenance(first!, event.id, done, { now: '2027-03-12' })
		).rejects.toThrow();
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
			`${equipmentColumns.join(';')}\nEQ-1;Optimist;Dériveurs;Optimist;;1;En service;;;01/05/2024;;`
		);
		const header = valueColumns.join(';');
		const wrong = readValueCsv(`${header}\nV-1;Coque;;01/05/2024;900;5;;EQ-9;;`);
		await expect(inventory.importInventory(items, wrong)).rejects.toThrow('EQ-9');
		expect(await db().equipment.count({ where: { reference: 'EQ-1' } })).toBe(0);
		const unknown = readValueCsv(`${header}\nV-2;Voile;;;10;;;EQ-1;2000-9999;`);
		await expect(inventory.importInventory(items, unknown)).rejects.toThrow('2000-9999');
		const values = readValueCsv(`${header}\nV-1;Coque;;01/05/2024;900;5;;EQ-1;;`);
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

	it('groups records in ensembles which follow their park, within three levels', async () => {
		await inventory.saveCategory('Catamarans');
		await expect(inventory.saveCategory('catamarans')).rejects.toThrow('existe déjà');
		const category = await db().equipmentCategory.findUniqueOrThrow({
			where: { name: 'Catamarans' }
		});
		await inventory.saveFleet('NC 12', category.id);
		const fleet = await db().fleet.findFirstOrThrow({ where: { name: 'NC 12' } });
		const one = async (name: string, input = {}) =>
			(await inventory.createEquipment({ ...equipment(name), ...input }, {})).ids[0]!;
		const motor = await one('Moteur');
		const boat = (
			await inventory.createEquipment(
				{ ...equipment('Bateau'), fleetId: fleet.id },
				{ value: value(40_000) }
			)
		).ids[0]!;
		const sail = await one('Voile');

		const named = await inventory.createAssembly(
			{ name: '', notes: '' },
			{ ...nowhere, fleetId: fleet.id },
			[boat, sail]
		);
		const ensemble = await db().assembly.findUniqueOrThrow({ where: { id: named } });
		expect(ensemble.name).toBe('Bateau + Voile');
		expect([ensemble.categoryId, ensemble.fleetId]).toEqual([category.id, fleet.id]);
		await inventory.addToAssembly(named, [motor]);
		for (const id of [boat, sail, motor]) {
			expect(await db().equipment.findUniqueOrThrow({ where: { id } })).toMatchObject({
				assemblyId: named,
				categoryId: category.id,
				fleetId: fleet.id
			});
		}

		// Every record stays a record of its own, and the ensemble only adds up
		const page = (await assemblyPage(named, '2026-06-01'))!;
		expect(page.members.map((member) => member.name)).toEqual(['Bateau', 'Moteur', 'Voile']);
		expect(page.whole).toMatchObject({ objects: 3, valueCents: 40_000 });
		const listed = await inventory.listEquipment();
		expect(listed.find((item) => item.id === boat)?.valueCents).toBe(40_000);

		const other = await inventory.createAssembly(
			{ name: 'Autre', notes: '' },
			{ ...nowhere, fleetId: fleet.id },
			[]
		);
		await expect(inventory.addToAssembly(other, [motor])).rejects.toThrow('fait déjà partie');
		await expect(inventory.createAssembly({ name: '', notes: '' }, nowhere, [])).rejects.toThrow(
			'un nom'
		);

		// Up to three levels, never inside itself
		const second = await inventory.createAssembly(
			{ name: 'Gréement', notes: '' },
			{ ...nowhere, parentId: named },
			[]
		);
		const third = await inventory.createAssembly(
			{ name: 'Voiles', notes: '' },
			{ ...nowhere, parentId: second },
			[]
		);
		await expect(
			inventory.createAssembly({ name: 'Trop', notes: '' }, { ...nowhere, parentId: third }, [])
		).rejects.toThrow('3 niveaux');
		await expect(inventory.moveAssembly(named, { ...nowhere, parentId: third })).rejects.toThrow(
			'lui-même'
		);
		await expect(inventory.moveAssembly(other, { ...nowhere, parentId: third })).rejects.toThrow(
			'3 niveaux'
		);
		expect(await db().assembly.findUniqueOrThrow({ where: { id: third } })).toMatchObject({
			categoryId: category.id,
			fleetId: fleet.id
		});
		expect((await assemblyPage(named, '2026-06-01'))!.children.map((c) => c.name)).toEqual([
			'Gréement'
		]);

		// A member follows its ensemble, and can leave it without changing place
		await inventory.updateEquipment(sail, equipment('Voile'));
		expect((await inventory.getEquipment(sail))!.fleetId).toBe(fleet.id);
		await inventory.setAssembly(motor, other);
		expect((await inventory.getEquipment(motor))!.assembly?.name).toBe('Autre');
		await inventory.setAssembly(motor, null);
		expect(await db().equipment.findUniqueOrThrow({ where: { id: motor } })).toMatchObject({
			assemblyId: null,
			fleetId: fleet.id
		});

		await expect(inventory.deleteCategory(category.id)).rejects.toThrow('déplacez');
		await inventory.deleteFleet(fleet.id);
		expect(await db().assembly.findUniqueOrThrow({ where: { id: third } })).toMatchObject({
			categoryId: category.id,
			fleetId: null
		});

		// Dissolving keeps what was inside, one level up
		await inventory.dissolveAssembly(second);
		expect((await db().assembly.findUniqueOrThrow({ where: { id: third } })).parentId).toBe(named);
		await inventory.setAssembly(motor, named);
		await expect(inventory.updateAssembly(named, { name: ' ', notes: '' })).rejects.toThrow('nom');
		await inventory.updateAssembly(named, { name: 'Catamaran complet', notes: 'À réviser' });
		// An ensemble put in one made after it: the order a backup restores must not depend on it
		await inventory.moveAssembly(other, { ...nowhere, parentId: third });
		expect((await db().assembly.findUniqueOrThrow({ where: { id: other } })).parentId).toBe(third);
	});

	it('imports records into the ensemble named on their line', async () => {
		const header = equipmentColumns.join(';');
		const items = readEquipmentCsv(
			`${header}\nP-2;Mât;Voiliers;Caravelles;Caravelle;1;;;;;;\nP-1;Caravelle;Voiliers;Caravelles;Caravelle;1;;;;;;\nP-3;Seule;Voiliers;;;1;;;;;;`
		);
		await inventory.importInventory(items, []);
		const rows = await db().equipment.findMany({
			where: { reference: { in: ['P-1', 'P-2', 'P-3'] } },
			include: { assembly: true, fleet: true },
			orderBy: { reference: 'asc' }
		});
		expect(rows.map((row) => row.assembly?.name ?? null)).toEqual(['Caravelle', 'Caravelle', null]);
		expect(rows[0]!.assemblyId).toBe(rows[1]!.assemblyId);
		expect(rows[0]!.fleet?.name).toBe('Caravelles');
		await inventory.importInventory(items, []);
		expect(await db().assembly.count({ where: { name: 'Caravelle' } })).toBe(1);
	});

	it('keeps records, values and documents through a backup', async () => {
		const item = await db().equipment.findUniqueOrThrow({ where: { reference: 'EQ-1' } });
		await attach({ equipmentId: item.id }, new File(['%PDF-1.4'], 'fiche.pdf'));
		const count = async () => [
			await db().equipment.count(),
			await db().assembly.count(),
			await db().equipment.count({ where: { assemblyId: { not: null } } }),
			(await db().assembly.findMany({ orderBy: { id: 'asc' } })).map((a) => [a.id, a.parentId]),
			await db().equipmentCategory.count(),
			await db().fleet.count(),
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

describe('putting existing equipment in a fleet', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	beforeAll(async () => {
		database = await freshDatabase();
	});
	afterAll(() => database.dispose());

	it('moves records into the fleet, and refuses a member of an ensemble on its own', async () => {
		await inventory.saveCategory('Voiliers collectifs');
		const voiliers = await db().equipmentCategory.findFirstOrThrow({
			where: { name: 'Voiliers collectifs' }
		});
		await inventory.saveFleet('Caravelles', voiliers.id);
		const caravelles = await db().fleet.findFirstOrThrow({ where: { name: 'Caravelles' } });
		const echo = (await inventory.createEquipment(equipment('Echo 90'))).ids[0]!;
		const sail = (await inventory.createEquipment(equipment('Voile'))).ids[0]!;
		const other = (await inventory.createEquipment(equipment('Autre'))).ids[0]!;
		const set = await inventory.createAssembly({ name: 'Echo', notes: '' }, nowhere, [sail]);

		expect(
			await inventory.classifyEquipment([echo], { categoryId: null, fleetId: caravelles.id })
		).toBe(1);
		const row = await db().equipment.findUniqueOrThrow({ where: { id: echo } });
		expect([row.categoryId, row.fleetId]).toEqual([voiliers.id, caravelles.id]);
		expect((await db().equipment.findUniqueOrThrow({ where: { id: other } })).fleetId).toBeNull();

		await expect(
			inventory.classifyEquipment([sail], { categoryId: null, fleetId: caravelles.id })
		).rejects.toThrow('fait partie');
		await expect(
			inventory.classifyEquipment([], { categoryId: null, fleetId: caravelles.id })
		).rejects.toThrow('au moins');
		await expect(
			inventory.classifyEquipment([echo], { categoryId: null, fleetId: 999 })
		).rejects.toThrow('parc');

		// Moving the ensemble takes its members along
		await inventory.moveAssembly(set, { ...nowhere, fleetId: caravelles.id });
		expect(await db().equipment.findUniqueOrThrow({ where: { id: sail } })).toMatchObject({
			categoryId: voiliers.id,
			fleetId: caravelles.id
		});
	});
});

describe('rearranging the inventory from the graph', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	beforeAll(async () => {
		database = await freshDatabase();
	});
	afterAll(() => database.dispose());

	const classes = async () => {
		await inventory.saveCategory('Bateaux');
		await inventory.saveCategory('Sécurité');
		let all = await inventory.classification();
		const boats = all.find((each) => each.name === 'Bateaux')!;
		await inventory.saveFleet('Optimist', boats.id);
		await inventory.saveFleet('Kayaks', boats.id);
		all = await inventory.classification();
		const fleets = all.find((each) => each.name === 'Bateaux')!.fleets;
		return {
			boats,
			safety: all.find((each) => each.name === 'Sécurité')!,
			optimist: fleets.find((each) => each.name === 'Optimist')!,
			kayaks: fleets.find((each) => each.name === 'Kayaks')!
		};
	};
	const boatsAndOptimist = async () => {
		const boats = (await inventory.classification()).find((each) => each.name === 'Bateaux')!;
		return { boats, optimist: boats.fleets.find((each) => each.name === 'Optimist')! };
	};
	const make = async (name: string, where: { categoryId: number | null; fleetId: number | null }) =>
		(await inventory.createEquipment({ ...equipment(name), ...where })).ids[0]!;
	const find = (id: number) => db().equipment.findUniqueOrThrow({ where: { id } });

	const assemble = (
		name: string,
		where: { categoryId: number; fleetId: number | null },
		ids: number[]
	) => inventory.createAssembly({ name, notes: '' }, { parentId: null, ...where }, ids);

	it('moves records, a member of an ensemble and a fleet in one go', async () => {
		const { boats, safety, optimist, kayaks } = await classes();
		const hull = await make('Coque', { categoryId: boats.id, fleetId: optimist.id });
		const kayak = await make('Kayak', { categoryId: boats.id, fleetId: kayaks.id });
		const sail = await make('Voile', { categoryId: boats.id, fleetId: optimist.id });
		const set = await assemble('Optimist 1', { categoryId: boats.id, fleetId: optimist.id }, [
			hull,
			sail
		]);

		const count = await inventory.moveInGraph([
			{ key: `e${kayak}`, to: `a${set}` },
			{ key: `e${sail}`, to: `f${kayaks.id}` },
			{ key: `f${kayaks.id}`, to: `c${safety.id}` }
		]);
		expect(count).toBe(3);
		expect(await find(kayak)).toMatchObject({ assemblyId: set, fleetId: optimist.id });
		expect(await find(sail)).toMatchObject({
			assemblyId: null,
			fleetId: kayaks.id,
			categoryId: safety.id
		});
		const fleet = await db().fleet.findUniqueOrThrow({ where: { id: kayaks.id } });
		expect(fleet.categoryId).toBe(safety.id);
	});

	it('lists the records filed directly in a family, not those of a fleet', async () => {
		const { boats, optimist } = await boatsAndOptimist();
		const safety = (await inventory.classification()).find((each) => each.name === 'Sécurité')!;
		await make('Gilet seul', { categoryId: safety.id, fleetId: null });
		await make('Coque 3', { categoryId: boats.id, fleetId: optimist.id });
		const found = await inventory.looseEquipment([boats.id, safety.id]);
		expect(found.map((item) => item.name)).toEqual(['Gilet seul']);
		expect(found[0]).toMatchObject({ categoryId: safety.id });
	});

	it('splits a lot into one record per article, sharing its value among them', async () => {
		const { boats, optimist } = await boatsAndOptimist();
		const { ids } = await inventory.createEquipment(
			{
				...equipment('Dérives'),
				quantity: 3,
				serialNumber: 'S1',
				categoryId: boats.id,
				fleetId: optimist.id,
				location: 'Hangar'
			},
			{ value: value(10_000) }
		);
		const [first] = ids as [number];
		await inventory.saveEvent(first, {
			kind: 'CHECK',
			date: '2026-02-01',
			label: 'Vue',
			costCents: null,
			purchaseId: null,
			transactionId: null,
			notes: ''
		});
		const created = await inventory.splitEquipment(first);
		expect(created).toHaveLength(3);
		expect(created[0]).toBe(first);
		const items = await db().equipment.findMany({
			where: { id: { in: created } },
			orderBy: { id: 'asc' },
			include: { shares: true, events: true }
		});
		expect(items.map((item) => item.name)).toEqual([
			'Dérives n° 1/3',
			'Dérives n° 2/3',
			'Dérives n° 3/3'
		]);
		expect(items.map((item) => item.quantity)).toEqual([1, 1, 1]);
		expect(items.map((item) => item.serialNumber)).toEqual(['S1', '', '']);
		expect(items.every((item) => item.fleetId === optimist.id && item.location === 'Hangar')).toBe(
			true
		);
		expect(items.map((item) => item.events.length)).toEqual([1, 0, 0]);
		const line = await db().assetLine.findFirstOrThrow({
			where: { shares: { some: { equipmentId: first } } },
			include: { shares: true }
		});
		expect(line.shares.map((share) => share.equipmentId).sort()).toEqual([...created].sort());
		await expect(inventory.splitEquipment(first)).rejects.toThrow('ne compte qu’un article');
	});

	it('keeps the ensemble of a lot when it is split', async () => {
		const lot = await make('Lot en ensemble', { categoryId: null, fleetId: null });
		await db().equipment.update({ where: { id: lot }, data: { quantity: 2 } });
		const set = await inventory.createAssembly({ name: 'Lot', notes: '' }, nowhere, [lot]);
		const ids = await inventory.splitEquipment(lot);
		for (const id of ids) expect((await find(id)).assemblyId).toBe(set);
	});

	it('adjusts what each record takes of a shared value, which stays the total', async () => {
		const { ids } = await inventory.createEquipment(
			{ ...equipment('Voiles'), quantity: 1 },
			{ count: 3, value: value(1000) }
		);
		const line = await db().assetLine.findFirstOrThrow({
			where: { shares: { some: { equipmentId: ids[0]! } } }
		});
		const cents = async () => (await inventory.lineSplit(line.id))!.parts.map((part) => part.cents);
		expect(await cents()).toEqual([334, 333, 333]);
		await inventory.splitLine(
			line.id,
			new Map([
				[ids[0]!, 500],
				[ids[1]!, 300],
				[ids[2]!, 200]
			])
		);
		expect(await cents()).toEqual([500, 300, 200]);
		const own = (await inventory.getEquipment(ids[1]!))!.lines[0]!;
		expect(own.shareCents).toBe(300);
		await expect(
			inventory.splitLine(
				line.id,
				new Map([
					[ids[0]!, 500],
					[ids[1]!, 300],
					[ids[2]!, 100]
				])
			)
		).rejects.toThrow(/de moins/);
		// Saving the value again with the same fiches and amount keeps the split
		const input = { ...value(1000), label: 'Voiles' };
		await inventory.saveLine(input, ids, line.id);
		expect(await cents()).toEqual([500, 300, 200]);
		await inventory.saveLine({ ...input, amountCents: 900 }, ids, line.id);
		expect(await cents()).toEqual([300, 300, 300]);
		await inventory.splitLine(
			line.id,
			new Map([
				[ids[0]!, 600],
				[ids[1]!, 200],
				[ids[2]!, 100]
			])
		);
		await inventory.splitLine(line.id, null);
		expect(await cents()).toEqual([300, 300, 300]);
	});

	it('takes the content of an ensemble along, and can leave it unclassified', async () => {
		const { boats, optimist } = await boatsAndOptimist();
		const safety = (await inventory.classification()).find((each) => each.name === 'Sécurité')!;
		const hull = await make('Coque 2', { categoryId: boats.id, fleetId: optimist.id });
		const part = await make('Pièce', { categoryId: boats.id, fleetId: optimist.id });
		const set = await assemble('Coque 2 complète', { categoryId: boats.id, fleetId: optimist.id }, [
			hull,
			part
		]);
		await inventory.moveInGraph([{ key: `a${set}`, to: `c${safety.id}` }]);
		expect(await find(part)).toMatchObject({
			categoryId: safety.id,
			fleetId: null,
			assemblyId: set
		});
		await inventory.moveInGraph([{ key: `a${set}`, to: 'sans' }]);
		expect(await find(part)).toMatchObject({ categoryId: null, fleetId: null, assemblyId: set });
		expect(await find(hull)).toMatchObject({ categoryId: null, assemblyId: set });
	});

	it('orders the steps which depend on each other', async () => {
		const { boats, optimist } = await boatsAndOptimist();
		const where = { categoryId: boats.id, fleetId: optimist.id };
		const top = await assemble('Niveau 1', where, []);
		const middle = await inventory.createAssembly(
			{ name: 'Niveau 2', notes: '' },
			{ ...nowhere, parentId: top },
			[]
		);
		const bottom = await inventory.createAssembly(
			{ name: 'Niveau 3', notes: '' },
			{ ...nowhere, parentId: middle },
			[]
		);
		const lone = await assemble('Seul', where, []);
		// It fits under the third level only once that one has been moved up: listed the other way round
		await inventory.moveInGraph([
			{ key: `a${lone}`, to: `a${bottom}` },
			{ key: `a${bottom}`, to: `f${optimist.id}` }
		]);
		const moved = await db().assembly.findMany({ where: { id: { in: [lone, bottom] } } });
		expect(moved.find((each) => each.id === lone)?.parentId).toBe(bottom);
		expect(moved.find((each) => each.id === bottom)?.parentId).toBeNull();
	});

	it('refuses everything when one step cannot be done', async () => {
		const { boats, optimist } = await boatsAndOptimist();
		const a = await make('A', { categoryId: boats.id, fleetId: optimist.id });
		await expect(
			inventory.moveInGraph([
				{ key: `e${a}`, to: 'sans' },
				{ key: `e${a}`, to: `e${a}` }
			])
		).rejects.toThrow('pas possible');
		expect(await find(a)).toMatchObject({ fleetId: optimist.id });
		await expect(inventory.moveInGraph([])).rejects.toThrow('Aucun');
		await expect(inventory.moveInGraph([{ key: 'f999', to: 'c999' }])).rejects.toThrow();
	});

	it('refuses a fleet whose name already exists in the target family', async () => {
		await inventory.saveCategory('Locaux');
		const locaux = (await inventory.classification()).find(
			(category) => category.name === 'Locaux'
		)!;
		const boats = (await inventory.classification()).find(
			(category) => category.name === 'Bateaux'
		)!;
		await inventory.saveFleet('Optimist', locaux.id);
		const fleet = boats.fleets.find((each) => each.name === 'Optimist')!;
		await expect(
			inventory.moveInGraph([{ key: `f${fleet.id}`, to: `c${locaux.id}` }])
		).rejects.toThrow('existe déjà');
	});
});
