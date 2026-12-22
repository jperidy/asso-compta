import {
	allocationProblem,
	spread,
	spreadProblem,
	type AllocationKind,
	type SpreadMode
} from '#lib/domain/allocation';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { room, capped } from './allocation-room';
import { listEquipment } from './inventory';

export interface AllocationInput {
	purchaseId: number | null;
	transactionId: number | null;
	categoryId: number;
	amountCents: number;
	label: string;
	targetKind: AllocationKind;
	targetId: number;
	mode: SpreadMode;
	/** Amounts typed for each record, when the spread is free */
	typed?: Map<number, number>;
}

type Source = { purchaseId: number | null; transactionId: number | null; categoryId: number };

/** What the expense holds on a nature of expense that may go to equipment, and what is already spread */
export async function basis(tx: Tx, source: Source, ignoring?: number) {
	const category = await tx.category.findUnique({ where: { id: source.categoryId } });
	if (!category || category.kind !== 'EXPENSE' || !category.onEquipment) {
		throw new BusinessError('Cette catégorie de dépense ne s’affecte pas à du matériel.');
	}
	let totalCents: number;
	let label: string;
	if (source.purchaseId) {
		const purchase = await tx.purchase.findUnique({
			where: { id: source.purchaseId },
			include: { lines: true }
		});
		if (!purchase) throw new BusinessError('Cette dépense n’existe plus.');
		if (purchase.cancelledAt) throw new BusinessError('Cette dépense est annulée.');
		const lines = purchase.lines.filter((line) => line.categoryId === source.categoryId);
		totalCents = lines.length
			? lines.reduce((sum, line) => sum + line.amountCents, 0)
			: purchase.lines.length === 0 && purchase.categoryId === source.categoryId
				? purchase.amountCents
				: 0;
		label = purchase.label;
	} else if (source.transactionId) {
		const bank = await tx.bankTransaction.findUnique({
			where: { id: source.transactionId },
			include: { matches: true }
		});
		if (!bank) throw new BusinessError('Ce mouvement n’existe plus.');
		if (bank.amountCents >= 0) throw new BusinessError('Seul un débit bancaire peut être affecté.');
		if (bank.matches.length) {
			throw new BusinessError('Ce débit est déjà rapproché d’une dépense : affectez la dépense.');
		}
		totalCents = -bank.amountCents;
		label = bank.label;
	} else {
		throw new BusinessError('Choisissez la dépense à affecter.');
	}
	if (totalCents === 0) throw new BusinessError('Cette dépense n’a rien sur cette catégorie.');
	const natureTaken = await tx.costAllocation.aggregate({
		where: {
			...(source.purchaseId
				? { purchaseId: source.purchaseId, categoryId: source.categoryId }
				: { transactionId: source.transactionId }),
			...(ignoring ? { NOT: { id: ignoring } } : {})
		},
		_sum: { amountCents: true }
	});
	const allocatedCents = natureTaken._sum.amountCents ?? 0;
	const whole = await room(tx, source, ignoring);
	const remainingCents = capped(totalCents - allocatedCents, whole.remainingCents);
	return { totalCents, allocatedCents, remainingCents, label };
}

const targetLabels = async (tx: Tx | ReturnType<typeof db>) => {
	const [equipment, assemblies, fleets, categories] = await Promise.all([
		tx.equipment.findMany({ select: { id: true, name: true } }),
		tx.assembly.findMany({ select: { id: true, name: true } }),
		tx.fleet.findMany({ select: { id: true, name: true } }),
		tx.equipmentCategory.findMany({ select: { id: true, name: true } })
	]);
	const map = (rows: { id: number; name: string }[]) => new Map(rows.map((r) => [r.id, r.name]));
	return {
		EQUIPMENT: map(equipment),
		ASSEMBLY: map(assemblies),
		FLEET: map(fleets),
		CATEGORY: map(categories)
	} satisfies Record<AllocationKind, Map<number, string>>;
};

/** The records a target holds today, those which left the park aside */
async function members(kind: AllocationKind, id: number) {
	const items = await listEquipment();
	let picked: typeof items;
	if (kind === 'EQUIPMENT') picked = items.filter((item) => item.id === id);
	else if (kind === 'FLEET') picked = items.filter((item) => item.fleetId === id);
	else if (kind === 'CATEGORY') picked = items.filter((item) => item.categoryId === id);
	else {
		const all = await db().assembly.findMany({ select: { id: true, parentId: true } });
		const family = [id];
		for (let i = 0; i < family.length; i++) {
			for (const each of all) if (each.parentId === family[i]) family.push(each.id);
		}
		picked = items.filter((item) => item.assemblyId !== null && family.includes(item.assemblyId));
	}
	return picked
		.filter((item) => item.state !== 'DISPOSED' || kind === 'EQUIPMENT')
		.map((item) => ({ id: item.id, name: item.name, valueCents: item.valueCents }));
}

async function theTarget(kind: AllocationKind, id: number) {
	const labels = await targetLabels(db());
	const name = labels[kind].get(id);
	if (!name) throw new BusinessError('La cible choisie n’existe plus.');
	return name;
}

/** The records of the target and the amount each takes, checked */
export async function plan(
	input: Pick<AllocationInput, 'amountCents' | 'targetKind' | 'targetId' | 'mode' | 'typed'>
) {
	await theTarget(input.targetKind, input.targetId);
	const found = await members(input.targetKind, input.targetId);
	if (found.length === 0) {
		throw new BusinessError('Il n’y a aucun matériel dans cette cible : rien à répartir.');
	}
	let shares: Map<number, number>;
	if (input.mode === 'free') {
		shares = new Map(found.map((member) => [member.id, input.typed?.get(member.id) ?? 0]));
		const problem = spreadProblem(input.amountCents, shares);
		if (problem) throw new BusinessError(problem);
	} else {
		shares = spread(input.amountCents, found, input.mode);
	}
	return { found, shares };
}

async function write(
	tx: Tx,
	id: number | null,
	input: AllocationInput,
	shares: Map<number, number>
) {
	const data = {
		categoryId: input.categoryId,
		amountCents: input.amountCents,
		label: input.label.trim().slice(0, 500),
		targetKind: input.targetKind,
		targetId: input.targetId
	};
	const allocation = id
		? await tx.costAllocation.update({ where: { id }, data })
		: await tx.costAllocation.create({
				data: { ...data, purchaseId: input.purchaseId, transactionId: input.transactionId }
			});
	await tx.costAllocationShare.deleteMany({ where: { allocationId: allocation.id } });
	await tx.costAllocationShare.createMany({
		data: [...shares].map(([equipmentId, amountCents]) => ({
			allocationId: allocation.id,
			equipmentId,
			amountCents
		}))
	});
	return allocation.id;
}

export async function createAllocation(input: AllocationInput) {
	const { shares } = await plan(input);
	return db().$transaction(async (tx) => {
		const room = await basis(tx, input);
		const problem = allocationProblem(input.amountCents, room.remainingCents);
		if (problem) throw new BusinessError(problem);
		return write(tx, null, input, shares);
	});
}

export async function updateAllocation(
	id: number,
	input: Omit<AllocationInput, 'purchaseId' | 'transactionId' | 'categoryId'>
) {
	const { shares } = await plan(input);
	return db().$transaction(async (tx) => {
		const before = await tx.costAllocation.findUnique({ where: { id } });
		if (!before) throw new BusinessError('Cette affectation n’existe plus.');
		const source = {
			purchaseId: before.purchaseId,
			transactionId: before.transactionId,
			categoryId: before.categoryId
		};
		const room = await basis(tx, source, id);
		const problem = allocationProblem(input.amountCents, room.remainingCents);
		if (problem) throw new BusinessError(problem);
		return write(tx, id, { ...source, ...input }, shares);
	});
}

export const deleteAllocation = (id: number) => db().costAllocation.deleteMany({ where: { id } });

/** A new split of an expense may not leave an allocated nature with less than what was allocated */
export async function assertSplitKeepsAllocations(
	tx: Tx,
	purchaseId: number,
	lines: { categoryId: number; amountCents: number }[]
) {
	const taken = await tx.costAllocation.groupBy({
		by: ['categoryId'],
		where: { purchaseId },
		_sum: { amountCents: true }
	});
	for (const row of taken) {
		const allocated = row._sum.amountCents ?? 0;
		const total = lines
			.filter((line) => line.categoryId === row.categoryId)
			.reduce((sum, line) => sum + line.amountCents, 0);
		if (Math.abs(total) < Math.abs(allocated) || Math.sign(total) !== Math.sign(allocated)) {
			const category = await tx.category.findUnique({ where: { id: row.categoryId } });
			throw new BusinessError(
				`Une partie de cette dépense est affectée à du matériel sur « ${category?.label} » : retirez d’abord l’affectation avant de réduire cette catégorie.`
			);
		}
	}
}

const include = {
	category: true,
	purchase: {
		select: { id: true, number: true, label: true, invoiceDate: true, cancelledAt: true }
	},
	transaction: { select: { id: true, label: true, date: true } },
	shares: { include: { equipment: { select: { id: true, name: true } } } }
} as const;

/** An allocation as shown: what it comes from, where it goes, and whether its spread needs a look */
async function present(rows: Awaited<ReturnType<typeof raw>>) {
	const labels = await targetLabels(db());
	const out = [];
	for (const row of rows) {
		const there = labels[row.targetKind].get(row.targetId);
		out.push({
			id: row.id,
			amountCents: row.amountCents,
			label: row.label,
			categoryId: row.categoryId,
			category: row.category.label,
			purchase: row.purchase,
			transaction: row.transaction,
			targetKind: row.targetKind,
			targetId: row.targetId,
			targetName: there ?? 'Cible supprimée',
			shares: row.shares
				.map((share) => ({
					equipmentId: share.equipmentId,
					name: share.equipment.name,
					amountCents: share.amountCents
				}))
				.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
		});
	}
	return out;
}

const raw = (where: object) =>
	db().costAllocation.findMany({ where, include, orderBy: { id: 'desc' } });

const live = { OR: [{ purchaseId: null }, { purchase: { cancelledAt: null } }] };

export const listAllocations = async () => present(await raw(live));

export const getAllocation = async (id: number) => (await present(await raw({ id })))[0] ?? null;

/** Allocations on an expense, and what is left to allocate on each nature that goes to equipment */
export async function purchaseAllocations(purchaseId: number) {
	const purchase = await db().purchase.findUnique({
		where: { id: purchaseId },
		include: { lines: { include: { category: true } } }
	});
	if (!purchase) return null;
	const rows = await present(await raw({ purchaseId }));
	const natures = new Map<number, { categoryId: number; category: string; totalCents: number }>();
	for (const line of purchase.lines) {
		if (!line.category.onEquipment) continue;
		const known = natures.get(line.categoryId);
		if (known) known.totalCents += line.amountCents;
		else
			natures.set(line.categoryId, {
				categoryId: line.categoryId,
				category: line.category.label,
				totalCents: line.amountCents
			});
	}
	const whole = await db().$transaction((tx) => room(tx, { purchaseId, transactionId: null }));
	return {
		cancelled: Boolean(purchase.cancelledAt),
		natures: [...natures.values()].map((nature) => {
			const allocatedCents = rows
				.filter((row) => row.categoryId === nature.categoryId)
				.reduce((sum, row) => sum + row.amountCents, 0);
			return {
				...nature,
				allocatedCents,
				remainingCents: capped(nature.totalCents - allocatedCents, whole.remainingCents)
			};
		}),
		allocations: rows
	};
}

/** What the expenses cost one record, and the allocations behind it, newest first */
export async function costsOfEquipment(equipmentId: number) {
	const rows = await present(await raw({ ...live, shares: { some: { equipmentId } } }));
	const mine = rows.map((row) => ({
		...row,
		shareCents: row.shares.find((share) => share.equipmentId === equipmentId)!.amountCents
	}));
	return { totalCents: mine.reduce((sum, row) => sum + row.shareCents, 0), allocations: mine };
}

/** Allocations which put a cost on any of these records, and what each costs them together */
export async function costsOfGroup(equipmentIds: number[]) {
	const rows = await present(
		await raw({ ...live, shares: { some: { equipmentId: { in: equipmentIds } } } })
	);
	const mine = rows.map((row) => ({
		...row,
		shareCents: row.shares
			.filter((share) => equipmentIds.includes(share.equipmentId))
			.reduce((sum, share) => sum + share.amountCents, 0)
	}));
	return { totalCents: mine.reduce((sum, row) => sum + row.shareCents, 0), allocations: mine };
}

export interface Candidate {
	key: string;
	purchaseId: number | null;
	transactionId: number | null;
	categoryId: number;
	category: string;
	date: string;
	label: string;
	totalCents: number;
	remainingCents: number;
}

/** Expense natures (and bank debits without any expense) which still have something to allocate */
export async function candidates(search = '') {
	const needle = search.trim().toLowerCase();
	const [lines, banks, taken, events, values] = await Promise.all([
		db().purchaseLine.findMany({
			where: { category: { onEquipment: true }, purchase: { cancelledAt: null } },
			include: { category: true, purchase: true }
		}),
		db().bankTransaction.findMany({
			where: { amountCents: { lt: 0 }, matches: { none: {} }, ignored: false, cashTransfer: false },
			orderBy: { date: 'desc' },
			take: 300
		}),
		db().costAllocation.groupBy({
			by: ['purchaseId', 'transactionId', 'categoryId'],
			_sum: { amountCents: true }
		}),
		db().equipmentEvent.groupBy({
			by: ['purchaseId', 'transactionId'],
			_sum: { costCents: true }
		}),
		db().assetLine.groupBy({ by: ['transactionId'], _sum: { amountCents: true } })
	]);
	const spent = new Map<string, number>();
	for (const row of taken) {
		const key = row.purchaseId ? `p${row.purchaseId}:${row.categoryId}` : `t${row.transactionId}`;
		spent.set(key, (spent.get(key) ?? 0) + (row._sum.amountCents ?? 0));
	}
	const byKey = new Map<string, Candidate>();
	for (const line of lines) {
		const key = `p${line.purchaseId}:${line.categoryId}`;
		const known = byKey.get(key);
		if (known) known.totalCents += line.amountCents;
		else
			byKey.set(key, {
				key,
				purchaseId: line.purchaseId,
				transactionId: null,
				categoryId: line.categoryId,
				category: line.category.label,
				date: line.purchase.invoiceDate,
				label: line.purchase.label,
				totalCents: line.amountCents,
				remainingCents: 0
			});
	}
	const result = [...byKey.values()];
	const first = await db().category.findFirst({
		where: { onEquipment: true, kind: 'EXPENSE', active: true },
		orderBy: { id: 'asc' }
	});
	for (const bank of banks) {
		if (!first) continue;
		result.push({
			key: `t${bank.id}:${first.id}`,
			purchaseId: null,
			transactionId: bank.id,
			categoryId: first.id,
			category: first.label,
			date: bank.date,
			label: bank.label,
			totalCents: -bank.amountCents,
			remainingCents: 0
		});
	}
	// What the journals and the values already took is taken out of the whole expense, whatever its nature
	const used = new Map<string, number>();
	const use = (key: string, cents: number | null) =>
		used.set(key, (used.get(key) ?? 0) + (cents ?? 0));
	for (const row of events) {
		use(row.purchaseId ? `p${row.purchaseId}` : `t${row.transactionId}`, row._sum.costCents);
	}
	for (const row of values)
		if (row.transactionId) use(`t${row.transactionId}`, row._sum.amountCents);
	for (const row of taken)
		use(row.purchaseId ? `p${row.purchaseId}` : `t${row.transactionId}`, row._sum.amountCents);
	const pool = new Map<string, number>();
	for (const each of result) {
		const key = each.purchaseId ? `p${each.purchaseId}` : `t${each.transactionId}`;
		pool.set(key, (pool.get(key) ?? 0) + each.totalCents);
	}
	return result
		.map((each) => {
			const key = each.purchaseId ? `p${each.purchaseId}` : `t${each.transactionId}`;
			const nature = each.totalCents - (spent.get(each.purchaseId ? each.key : key) ?? 0);
			return {
				...each,
				remainingCents: capped(nature, (pool.get(key) ?? 0) - (used.get(key) ?? 0))
			};
		})
		.filter((each) => each.remainingCents !== 0)
		.filter((each) => !needle || `${each.label} ${each.category}`.toLowerCase().includes(needle))
		.sort((a, b) => b.date.localeCompare(a.date))
		.slice(0, 100);
}

/** Natures which may be allocated, for a bank debit */
export const equipmentCategories = () =>
	db().category.findMany({
		where: { onEquipment: true, kind: 'EXPENSE', active: true },
		orderBy: { label: 'asc' }
	});

export const allocationTargets = async () => {
	const labels = await targetLabels(db());
	return (Object.keys(labels) as AllocationKind[]).map((kind) => ({
		kind,
		items: [...labels[kind]]
			.map(([id, name]) => ({ id, name }))
			.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
	}));
};

export const sourceInfo = (source: Source) => db().$transaction((tx) => basis(tx, source));
