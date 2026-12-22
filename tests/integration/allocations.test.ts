import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBackup, readBackup, restoreBackup } from '#lib/server/backup';
import { db } from '#lib/server/db';
import * as allocations from '#lib/server/services/allocations';
import { lineWorklist, nextTodo } from '#lib/server/services/line-worklist';
import * as inventory from '#lib/server/services/inventory';
import { cancelPurchase, createPurchase, setPurchaseLines } from '#lib/server/services/purchases';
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

const input = (over: Partial<allocations.AllocationInput>): allocations.AllocationInput => ({
	purchaseId: null,
	transactionId: null,
	categoryId: 0,
	amountCents: 0,
	label: '',
	targetKind: 'EQUIPMENT',
	targetId: 0,
	mode: 'equal',
	...over
});

describe('cost allocations', () => {
	let database: Awaited<ReturnType<typeof freshDatabase>>;
	let repair: { id: number };
	let rent: { id: number };
	let purchaseId: number;
	let fleetId: number;
	let assemblyId: number;
	let boat: number;
	let sail: number;
	let motor: number;

	beforeAll(async () => {
		database = await freshDatabase();
		repair = await category('Entretien et réparation');
		rent = await category('Locations immobilières');
		const family = await inventory.saveCategory('Voiliers');
		void family;
		const familyRow = await db().equipmentCategory.findFirstOrThrow({
			where: { name: 'Voiliers' }
		});
		fleetId = (await inventory.saveFleet('Flotte A', familyRow.id)).id;
		const one = async (name: string, withFleet = true) =>
			(await inventory.createEquipment({ ...equipment(name), fleetId: withFleet ? fleetId : null }))
				.ids[0]!;
		boat = await one('Bateau');
		sail = await one('Voile');
		motor = await one('Moteur');
		assemblyId = await inventory.createAssembly(
			{ name: 'Bateau complet', notes: '' },
			{ parentId: null, categoryId: null, fleetId },
			[boat, sail]
		);
		purchaseId = (
			await createPurchase({
				contactId: null,
				claimantName: 'Camille',
				label: 'Chantier naval',
				supplierRef: '',
				invoiceDate: '2026-03-01',
				dueDate: null,
				amountCents: 100_000,
				categoryId: repair.id,
				lines: [
					{
						label: 'Réparation',
						amountCents: 80_000,
						categoryId: repair.id,
						axisValueId: null,
						serviceStart: '',
						serviceEnd: ''
					},
					{
						label: 'Loyer',
						amountCents: 20_000,
						categoryId: rent.id,
						axisValueId: null,
						serviceStart: '',
						serviceEnd: ''
					}
				],
				needsReview: false
			})
		).id;
	});
	afterAll(() => database.dispose());

	it('only offers natures marked for equipment', async () => {
		const purchase = (await allocations.purchaseAllocations(purchaseId))!;
		expect(purchase.natures).toMatchObject([
			{ category: 'Entretien et réparation', totalCents: 80_000, remainingCents: 80_000 }
		]);
		await expect(
			allocations.createAllocation(
				input({ purchaseId, categoryId: rent.id, amountCents: 1000, targetId: boat })
			)
		).rejects.toThrow('ne se rattache pas');
	});

	it('allocates a part to one record, then the rest to a fleet spread equally and frozen', async () => {
		await allocations.createAllocation(
			input({ purchaseId, categoryId: repair.id, amountCents: 20_000, targetId: boat })
		);
		await expect(
			allocations.createAllocation(
				input({
					purchaseId,
					categoryId: repair.id,
					amountCents: 60_001,
					targetKind: 'FLEET',
					targetId: fleetId
				})
			)
		).rejects.toThrow('dépasse');
		const id = await allocations.createAllocation(
			input({
				purchaseId,
				categoryId: repair.id,
				amountCents: 60_000,
				targetKind: 'FLEET',
				targetId: fleetId
			})
		);
		const row = (await allocations.getAllocation(id))!;
		expect(row.shares.map((s) => [s.name, s.amountCents])).toEqual([
			['Bateau', 20_000],
			['Moteur', 20_000],
			['Voile', 20_000]
		]);
		expect((await allocations.costsOfEquipment(boat)).totalCents).toBe(40_000);
		expect((await allocations.costsOfGroup([boat, sail, motor])).totalCents).toBe(80_000);
		const left = (await allocations.purchaseAllocations(purchaseId))!;
		expect(left.natures[0]).toMatchObject({ allocatedCents: 80_000, remainingCents: 0 });
		await expect(
			allocations.createAllocation(
				input({ purchaseId, categoryId: repair.id, amountCents: 1, targetId: boat })
			)
		).rejects.toThrow('entièrement');

		// A record which arrives later changes nothing
		const late = (await inventory.createEquipment({ ...equipment('Gouvernail'), fleetId })).ids[0]!;
		expect((await allocations.getAllocation(id))!.shares).toHaveLength(3);
		expect((await allocations.costsOfEquipment(late)).totalCents).toBe(0);
		await allocations.updateAllocation(id, {
			amountCents: 60_000,
			label: '',
			targetKind: 'FLEET',
			targetId: fleetId,
			mode: 'equal'
		});
		const again = (await allocations.getAllocation(id))!;
		expect(again.shares.map((s) => s.amountCents)).toEqual([15_000, 15_000, 15_000, 15_000]);
	});

	it('takes a free spread only when it adds up', async () => {
		const id = (await db().costAllocation.findFirstOrThrow({ where: { targetKind: 'EQUIPMENT' } }))
			.id;
		await expect(
			allocations.updateAllocation(id, {
				amountCents: 20_000,
				label: '',
				targetKind: 'ASSEMBLY',
				targetId: assemblyId,
				mode: 'free',
				typed: new Map([
					[boat, 5000],
					[sail, 5000]
				])
			})
		).rejects.toThrow('n’atteignent pas');
		await allocations.updateAllocation(id, {
			amountCents: 20_000,
			label: 'Coque',
			targetKind: 'ASSEMBLY',
			targetId: assemblyId,
			mode: 'free',
			typed: new Map([
				[boat, 15_000],
				[sail, 5000]
			])
		});
		expect((await allocations.getAllocation(id))!.shares.map((s) => s.amountCents)).toEqual([
			15_000, 5000
		]);
	});

	it('refuses a new split which would take back what is allocated', async () => {
		await expect(
			setPurchaseLines(purchaseId, [
				{
					label: 'Tout en loyer',
					amountCents: 100_000,
					categoryId: rent.id,
					axisValueId: null,
					serviceStart: '',
					serviceEnd: ''
				}
			])
		).rejects.toThrow('retirez d’abord le rattachement');
	});

	it('refuses a target with nothing in it', async () => {
		const empty = (
			await inventory.saveFleet('Vide', (await db().equipmentCategory.findFirstOrThrow()).id)
		).id;
		const other = await createPurchase({
			contactId: null,
			claimantName: 'Camille',
			label: 'Essence',
			supplierRef: '',
			invoiceDate: '2026-03-02',
			dueDate: null,
			amountCents: 5000,
			categoryId: (await category('Carburant')).id,
			needsReview: false
		});
		await expect(
			allocations.createAllocation(
				input({
					purchaseId: other.id,
					categoryId: (await category('Carburant')).id,
					amountCents: 5000,
					targetKind: 'FLEET',
					targetId: empty
				})
			)
		).rejects.toThrow('aucun matériel');
		const id = await allocations.createAllocation(
			input({
				purchaseId: other.id,
				categoryId: (await category('Carburant')).id,
				amountCents: 5000,
				targetId: motor
			})
		);
		expect((await allocations.candidates('essence')).length).toBe(0);
		await cancelPurchase(other.id);
		expect((await allocations.costsOfEquipment(motor)).allocations.map((a) => a.id)).not.toContain(
			id
		);
	});

	it('allocates a bank debit without any expense', async () => {
		const account = await db().bankAccount.create({
			data: {
				bankId: 'b',
				branchId: 'g',
				number: '1',
				name: 'Compte',
				accountCode: '512',
				balanceCents: 0,
				balanceDate: '2026-01-01',
				knownSince: '2026-01-01'
			}
		});
		const debit = await db().bankTransaction.create({
			data: {
				accountId: account.id,
				fitid: 'x1',
				date: '2026-04-01',
				amountCents: -9000,
				label: 'Quincaillerie'
			}
		});
		const small = await category('Petit équipement et entretien');
		const found = await allocations.candidates('quincaillerie');
		expect(found).toMatchObject([{ transactionId: debit.id, remainingCents: 9000 }]);
		await allocations.createAllocation(
			input({ transactionId: debit.id, categoryId: small.id, amountCents: 9000, targetId: sail })
		);
		expect((await allocations.candidates('quincaillerie')).length).toBe(0);
		await expect(
			allocations.createAllocation(
				input({ transactionId: debit.id, categoryId: rent.id, amountCents: 100, targetId: sail })
			)
		).rejects.toThrow('ne se rattache pas');
	});

	it('never counts a part of an expense twice, yet lets one expense feed both circuits', async () => {
		const fuel = await category('Carburant');
		const assets = await category('Immobilisation : matériel et machines');
		const mixed = (
			await createPurchase({
				contactId: null,
				claimantName: 'Camille',
				label: 'Voiles et accastillage',
				supplierRef: '',
				invoiceDate: '2026-05-01',
				dueDate: null,
				amountCents: 10_000,
				categoryId: assets.id,
				lines: [
					{
						label: 'Voiles',
						amountCents: 6000,
						categoryId: assets.id,
						axisValueId: null,
						serviceStart: '',
						serviceEnd: ''
					},
					{
						label: 'Accastillage',
						amountCents: 4000,
						categoryId: fuel.id,
						axisValueId: null,
						serviceStart: '',
						serviceEnd: ''
					}
				],
				needsReview: false
			})
		).id;
		const value = {
			label: 'Voiles',
			family: 'Voile',
			date: '2026-05-01',
			amountCents: 6000,
			years: 5,
			accountCode: '2154',
			purchaseId: mixed,
			transactionId: null,
			investmentItemId: null,
			notes: ''
		};
		// The immobilised part goes to the values, the charges part to allocations, on the same expense
		await inventory.createEquipment(equipment('Voiles neuves'), { value });
		const found = await allocations.candidates('Voiles et accastillage');
		expect(found).toMatchObject([{ purchaseId: mixed, remainingCents: 4000 }]);
		await allocations.createAllocation(
			input({ purchaseId: mixed, categoryId: fuel.id, amountCents: 3000, targetId: boat })
		);
		// The value form shows the lines and only takes what is immobilised
		const shown = (await inventory.linkedInvoice({ purchaseId: mixed, transactionId: null }))!;
		expect(shown).toMatchObject({ valueCents: 6000, accountCode: '2154', chosenLine: null });
		expect(shown.lines.map((line) => line.amountCents)).toEqual([6000, 4000]);
		expect(
			(await inventory.linkedInvoice({ purchaseId: mixed, transactionId: null }, 2))!.valueCents
		).toBe(4000);
		// A repair cost noted in a journal takes its part of what was left
		await expect(
			inventory.saveEvent(sail, {
				date: '2026-05-02',
				kind: 'REPAIR',
				label: 'Reprise',
				costCents: 2000,
				purchaseId: mixed,
				transactionId: null,
				notes: ''
			} as never)
		).rejects.toThrow('compté deux fois');
		await inventory.saveEvent(sail, {
			date: '2026-05-02',
			kind: 'REPAIR',
			label: 'Reprise',
			costCents: 1000,
			purchaseId: mixed,
			transactionId: null,
			notes: ''
		} as never);
		// The expense lists its lines: the value matches the line of the same amount, the allocation the nature
		const work = (await lineWorklist(mixed))!;
		expect(work.lines.map((line) => [line.label, line.kind, line.status, line.doneCents])).toEqual([
			['Voiles', 'asset', 'done', 6000],
			['Accastillage', 'charge', 'partial', 3000]
		]);
		expect(work.lines[0]!.targets.map((target) => target.name)).toEqual(['Voiles neuves']);
		expect(work.treated).toBe(1);
		expect((await nextTodo(mixed, 1))!.position).toBe(2);
		// A value of another amount is shown apart, and leaves the line to do
		await inventory.createEquipment(equipment('Autre'), { value: { ...value, amountCents: 5000 } });
		expect((await lineWorklist(mixed))!.otherValues).toMatchObject([{ amountCents: 5000 }]);
		expect((await allocations.candidates('Voiles et accastillage')).length).toBe(0);
		await expect(
			allocations.createAllocation(
				input({ purchaseId: mixed, categoryId: fuel.id, amountCents: 1, targetId: boat })
			)
		).rejects.toThrow();
	});

	it('reports the costs of a fiscal year up the tree, and what is left per account', async () => {
		const report = await allocations.costReport(2026);
		const allocated = report.accounts.reduce((sum, row) => sum + row.allocatedCents, 0);
		expect(allocated).toBeGreaterThan(0);
		// Allocated expenses, plus what the journals of the records noted this year
		expect(report.totals.costCents).toBe(allocated + 1000);
		const family = report.table.find((row) => row.label === 'Voiliers')!;
		expect(family).toMatchObject({ depth: 0, costCents: report.totals.costCents });
		expect(report.table.find((row) => row.label === 'Flotte A')).toMatchObject({ depth: 1 });
		const nested = report.table.find((row) => row.label === 'Bateau complet');
		expect(nested).toBeDefined();
		expect(report.accounts.find((row) => row.label === 'Entretien et réparation')).toMatchObject({
			spentCents: 80_000,
			allocatedCents: 80_000,
			remainingCents: 0
		});
		expect(
			report.accounts.find((row) => row.label === 'Débits bancaires sans dépense')
		).toMatchObject({
			spentCents: 9000,
			allocatedCents: 9000,
			remainingCents: 0
		});
		// What a journal took from an expense is not left to allocate again
		expect(report.accounts.find((row) => row.label === 'Carburant')).toMatchObject({
			spentCents: 4000,
			allocatedCents: 3000,
			journalCents: 1000,
			remainingCents: 0
		});
		expect((await allocations.costReport(2025)).totals.costCents).toBe(0);
	});

	it('offers parks, ensembles and families to attach a value to at once', async () => {
		const groups = await allocations.groupChoices();
		expect(groups).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ key: `f${fleetId}`, label: 'Parc : Flotte A' }),
				expect.objectContaining({
					key: `a${assemblyId}`,
					label: 'Ensemble : Bateau complet',
					ids: expect.arrayContaining([boat, sail])
				})
			])
		);
	});

	it('survives a backup and a restore', async () => {
		const before = await db().costAllocationShare.count();
		expect(before).toBeGreaterThan(0);
		await restoreBackup(await readBackup(await createBackup()));
		expect(await db().costAllocationShare.count()).toBe(before);
	});
});
