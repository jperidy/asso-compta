import {
	allocationProblem,
	costDate,
	costRows,
	kindNames,
	targetKey,
	noFigures,
	type CostNode,
	type Figures,
	spread,
	spreadProblem,
	type AllocationKind,
	type SpreadMode
} from '#lib/domain/allocation';
import { db, type Tx } from '../db';
import { BusinessError } from '../errors';
import { room, capped } from './allocation-room';
import { fiscalYearBounds } from '#lib/domain/dates';
import { listEquipment, startMonth } from './inventory';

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
	/** The records of a free selection, when its spread is not typed */
	picked?: number[];
}

type Source = { purchaseId: number | null; transactionId: number | null; categoryId: number };

/** What the expense holds on a nature of expense that may go to equipment, and what is already spread */
export async function basis(tx: Tx, source: Source, ignoring?: number) {
	const category = await tx.category.findUnique({ where: { id: source.categoryId } });
	if (!category || category.kind !== 'EXPENSE' || !category.onEquipment) {
		throw new BusinessError('Cette catégorie de dépense ne se rattache pas à du matériel.');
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
		if (bank.amountCents >= 0)
			throw new BusinessError('Seul un débit bancaire peut être rattaché.');
		if (bank.matches.length) {
			throw new BusinessError('Ce débit est déjà rapproché d’une dépense : rattachez la dépense.');
		}
		totalCents = -bank.amountCents;
		label = bank.label;
	} else {
		throw new BusinessError('Choisissez la dépense à rattacher.');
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
	} satisfies Record<Exclude<AllocationKind, 'SELECTION'>, Map<number, string>>;
};

/** The records a target holds today, those which left the park aside */
async function members(kind: AllocationKind, id: number, wanted: number[] = []) {
	const items = await listEquipment();
	let picked: typeof items;
	if (kind === 'SELECTION') picked = items.filter((item) => wanted.includes(item.id));
	else if (kind === 'EQUIPMENT') picked = items.filter((item) => item.id === id);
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
		.filter((item) => item.state !== 'DISPOSED' || kind === 'EQUIPMENT' || kind === 'SELECTION')
		.map((item) => ({ id: item.id, name: item.name, valueCents: item.valueCents }));
}

async function theTarget(kind: AllocationKind, id: number) {
	if (kind === 'SELECTION') return 'Sélection';
	const labels = await targetLabels(db());
	const name = labels[kind].get(id);
	if (!name) throw new BusinessError('La cible choisie n’existe plus.');
	return name;
}

/** The records of the target and the amount each takes, checked */
export async function plan(
	input: Pick<
		AllocationInput,
		'amountCents' | 'targetKind' | 'targetId' | 'mode' | 'typed' | 'picked'
	>
) {
	await theTarget(input.targetKind, input.targetId);
	const selection = input.targetKind === 'SELECTION';
	if (!selection && input.picked?.length) {
		throw new BusinessError(
			'Vous avez coché des matériels mais choisi une autre cible : choisissez « Sélection » ou décochez-les.'
		);
	}
	const wanted = selection ? [...new Set(input.picked ?? [...(input.typed?.keys() ?? [])])] : [];
	const found = await members(input.targetKind, input.targetId, wanted);
	if (found.length === 0) {
		throw new BusinessError(
			selection
				? 'Cochez au moins un matériel.'
				: 'Il n’y a aucun matériel dans cette cible : rien à répartir.'
		);
	}
	let shares: Map<number, number>;
	if (input.mode === 'free') {
		shares = new Map(found.map((member) => [member.id, input.typed?.get(member.id) ?? 0]));
		// In a selection, a part left at zero takes the record out of it
		if (selection) for (const [id, cents] of shares) if (cents === 0) shares.delete(id);
		if (shares.size === 0) throw new BusinessError('Gardez au moins un matériel avec une part.');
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
		if (!before) throw new BusinessError('Ce rattachement n’existe plus.');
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
				`Une partie de cette dépense est rattachée à du matériel sur « ${category?.label} » : retirez d’abord le rattachement avant de réduire cette catégorie.`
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
		const there =
			row.targetKind === 'SELECTION'
				? row.shares.length === 1
					? row.shares[0]!.equipment.name
					: `${row.shares.length} matériels`
				: labels[row.targetKind].get(row.targetId);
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
/** Parks, ensembles and families, each with the records it holds: to tick them all at once */
export async function groupChoices() {
	const [targets, items, assemblies] = await Promise.all([
		allocationTargets(),
		db().equipment.findMany({
			where: { state: { not: 'DISPOSED' } },
			select: { id: true, categoryId: true, fleetId: true, assemblyId: true }
		}),
		db().assembly.findMany({ select: { id: true, parentId: true } })
	]);
	const family = (id: number) => {
		const ids = [id];
		for (let i = 0; i < ids.length; i++) {
			for (const each of assemblies) if (each.parentId === ids[i]) ids.push(each.id);
		}
		return ids;
	};
	const held = (kind: Exclude<AllocationKind, 'SELECTION'>, id: number) =>
		items
			.filter((item) =>
				kind === 'FLEET'
					? item.fleetId === id
					: kind === 'CATEGORY'
						? item.categoryId === id
						: item.assemblyId !== null && family(id).includes(item.assemblyId)
			)
			.map((item) => item.id);
	return targets
		.filter((group) => group.kind !== 'EQUIPMENT')
		.flatMap((group) =>
			group.items
				.map((item) => ({
					key: targetKey(group.kind, item.id),
					label: `${kindNames[group.kind]} : ${item.name}`,
					ids: held(group.kind, item.id)
				}))
				.filter((choice) => choice.ids.length)
		);
}

export const equipmentCategories = () =>
	db().category.findMany({
		where: { onEquipment: true, kind: 'EXPENSE', active: true },
		orderBy: { label: 'asc' }
	});

export const allocationTargets = async () => {
	const labels = await targetLabels(db());
	return (Object.keys(labels) as Exclude<AllocationKind, 'SELECTION'>[]).map((kind) => ({
		kind,
		items: [...labels[kind]]
			.map(([id, name]) => ({ id, name }))
			.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
	}));
};

export const sourceInfo = (source: Source) => db().$transaction((tx) => basis(tx, source));

/** Costs allocated in a fiscal year, in the tree of the inventory, and what is left to allocate per account */
export async function costReport(year: number) {
	const month = await startMonth();
	const yearOf = (date: string) => Number(fiscalYearBounds(date, month).startDate.slice(0, 4));
	const [rows, items, assemblies, families, purchases, debits, events, values, valued] =
		await Promise.all([
			db().costAllocation.findMany({
				where: live,
				include: {
					shares: true,
					category: true,
					purchase: { include: { lines: true } },
					transaction: true
				}
			}),
			db().equipment.findMany({
				select: { id: true, name: true, categoryId: true, fleetId: true, assemblyId: true }
			}),
			db().assembly.findMany({
				select: { id: true, name: true, parentId: true, categoryId: true, fleetId: true }
			}),
			db().equipmentCategory.findMany({
				orderBy: { name: 'asc' },
				include: { fleets: { orderBy: { name: 'asc' } } }
			}),
			db().purchase.findMany({
				where: { cancelledAt: null },
				include: { lines: { include: { category: true } }, category: true }
			}),
			db().bankTransaction.findMany({
				where: {
					amountCents: { lt: 0 },
					matches: { none: {} },
					ignored: false,
					cashTransfer: false
				}
			}),
			db().equipmentEvent.findMany({ where: { costCents: { not: null }, planned: false } }),
			db().assetLine.findMany({ where: { transactionId: { not: null } } }),
			listEquipment(`${year}-${String(month).padStart(2, '0')}-01`)
		]);
	// One expense nature is dated once, from the start of its service, so that what is spent
	// and what is allocated on it always fall in the same fiscal year
	const natureDate = (
		purchase: { invoiceDate: string; lines: { categoryId: number; serviceStart: string }[] },
		categoryId: number
	) =>
		costDate(
			purchase.invoiceDate,
			purchase.lines
				.filter((line) => line.categoryId === categoryId)
				.map((line) => line.serviceStart)
		);
	const dateOf = (row: (typeof rows)[number]) =>
		row.purchase ? natureDate(row.purchase, row.categoryId) : (row.transaction?.date ?? '');
	const unmatched = 0;
	type Account = {
		accountCode: string;
		label: string;
		spentCents: number;
		allocatedCents: number;
		journalCents: number;
	};
	const byAccount = new Map<string, Account>();
	const account = (code: string, label: string) => {
		let known = byAccount.get(code);
		if (!known) {
			known = { accountCode: code, label, spentCents: 0, allocatedCents: 0, journalCents: 0 };
			byAccount.set(code, known);
		}
		return known;
	};
	const bankAccount = () => account(`${unmatched}`, 'Débits bancaires sans dépense');
	// What each expense gave, by nature: lines of the natures marked for equipment, or the expense itself
	const firstNature = new Map<number, string>();
	for (const purchase of purchases) {
		const natures = new Map<number, { code: string; label: string; cents: number }>();
		if (purchase.lines.length === 0) {
			if (purchase.category.onEquipment) {
				natures.set(purchase.categoryId, {
					code: purchase.category.accountCode,
					label: purchase.category.label,
					cents: purchase.amountCents
				});
			}
		}
		for (const line of purchase.lines) {
			if (!line.category.onEquipment) continue;
			const known = natures.get(line.categoryId);
			if (known) known.cents += line.amountCents;
			else
				natures.set(line.categoryId, {
					code: line.category.accountCode,
					label: line.category.label,
					cents: line.amountCents
				});
		}
		for (const [categoryId, nature] of natures) {
			if (yearOf(natureDate(purchase, categoryId)) !== year) continue;
			account(nature.code, nature.label).spentCents += nature.cents;
			if (!firstNature.has(purchase.id)) firstNature.set(purchase.id, nature.code);
		}
	}
	const own = new Map<number, number>();
	for (const row of rows) {
		if (yearOf(dateOf(row)) !== year) continue;
		const target = row.purchase
			? account(row.category.accountCode, row.category.label)
			: bankAccount();
		target.allocatedCents += row.shares.reduce((sum, share) => sum + share.amountCents, 0);
		for (const share of row.shares) {
			own.set(share.equipmentId, (own.get(share.equipmentId) ?? 0) + share.amountCents);
		}
	}
	for (const debit of debits) {
		if (yearOf(debit.date) !== year) continue;
		if (rows.some((row) => row.transactionId === debit.id))
			bankAccount().spentCents += -debit.amountCents;
	}
	// Costs noted in the journal of a record belong to it, as running costs of their own year
	for (const event of events) {
		if (yearOf(event.date) !== year) continue;
		if (event.kind !== 'DISPOSAL') {
			own.set(event.equipmentId, (own.get(event.equipmentId) ?? 0) + (event.costCents ?? 0));
		}
		if (event.purchaseId) {
			const code = firstNature.get(event.purchaseId);
			if (code) byAccount.get(code)!.journalCents += event.costCents ?? 0;
		} else if (
			event.transactionId &&
			rows.some((row) => row.transactionId === event.transactionId)
		) {
			bankAccount().journalCents += event.costCents ?? 0;
		}
	}
	for (const value of values) {
		if (yearOf(value.date) !== year) continue;
		if (rows.some((row) => row.transactionId === value.transactionId)) {
			bankAccount().journalCents += value.amountCents;
		}
	}
	const fleetFamily = new Map(
		families.flatMap((f) => f.fleets.map((fleet) => [fleet.id, f.id] as const))
	);
	const familyOf = (place: { categoryId: number | null; fleetId: number | null }) =>
		place.fleetId ? (fleetFamily.get(place.fleetId) ?? null) : place.categoryId;
	const known = new Set(assemblies.map((a) => a.id));
	const figures = new Map(valued.map((item) => [item.id, item]));
	const equipmentNode = (item: (typeof items)[number]): CostNode => {
		const known = figures.get(item.id);
		const present = known && known.state !== 'DISPOSED';
		return {
			key: `e${item.id}`,
			label: item.name,
			href: `/inventaire/${item.id}`,
			own: {
				purchaseCents: present ? known.valueCents : 0,
				netCents: present ? known.netCents : 0,
				costCents: own.get(item.id) ?? 0
			},
			children: []
		};
	};
	const assemblyNode = (assembly: (typeof assemblies)[number]): CostNode => ({
		key: `a${assembly.id}`,
		label: assembly.name,
		href: `/inventaire/ensembles/${assembly.id}`,
		own: noFigures,
		children: [
			...assemblies.filter((a) => a.parentId === assembly.id).map(assemblyNode),
			...items.filter((i) => i.assemblyId === assembly.id).map(equipmentNode)
		]
	});
	const placed = (categoryId: number | null, fleetId: number | null): CostNode[] => [
		...assemblies
			.filter(
				(a) =>
					(!a.parentId || !known.has(a.parentId)) &&
					familyOf(a) === categoryId &&
					(a.fleetId ?? null) === fleetId
			)
			.map(assemblyNode),
		...items
			.filter(
				(i) =>
					(!i.assemblyId || !known.has(i.assemblyId)) &&
					familyOf(i) === categoryId &&
					(i.fleetId ?? null) === fleetId
			)
			.map(equipmentNode)
	];
	const tree: CostNode[] = [
		...families.map((family) => ({
			key: `c${family.id}`,
			label: family.name,
			href: `/inventaire/groupe/c${family.id}`,
			own: noFigures,
			children: [
				...family.fleets.map((fleet) => ({
					key: `f${fleet.id}`,
					label: fleet.name,
					href: `/inventaire/groupe/f${fleet.id}`,
					own: noFigures,
					children: placed(family.id, fleet.id)
				})),
				...placed(family.id, null)
			]
		})),
		{
			key: 'sans',
			label: 'Non classé',
			href: '/inventaire/groupe/sans',
			own: noFigures,
			children: placed(null, null)
		}
	];
	const table = costRows(tree);
	const accounts = [...byAccount.values()]
		.map((each) => ({
			...each,
			remainingCents: each.spentCents - each.allocatedCents - each.journalCents
		}))
		.sort((a, b) => a.accountCode.localeCompare(b.accountCode));
	const years = new Set<number>([year]);
	for (const row of rows) years.add(yearOf(dateOf(row)));
	for (const purchase of purchases) years.add(yearOf(purchase.invoiceDate));
	return {
		table,
		totals: table
			.filter((row) => row.depth === 0)
			.reduce<Figures>(
				(sum, row) => ({
					purchaseCents: sum.purchaseCents + row.purchaseCents,
					netCents: sum.netCents + row.netCents,
					costCents: sum.costCents + row.costCents
				}),
				noFigures
			),
		accounts,
		years: [...years].filter(Boolean).sort((a, b) => b - a)
	};
}

/** What each of these expenses is attached to: allocations, values and journal lines, by the names of their targets */
export async function purchaseLinks(purchaseIds: number[]) {
	const links = new Map<number, string[]>();
	if (!purchaseIds.length) return links;
	const add = (id: number | null, names: string[]) => {
		if (id === null) return;
		const held = links.get(id) ?? [];
		for (const name of names) if (!held.includes(name)) held.push(name);
		links.set(id, held);
	};
	const [rows, values, events] = await Promise.all([
		raw({ purchaseId: { in: purchaseIds } }),
		db().assetLine.findMany({
			where: { purchaseId: { in: purchaseIds } },
			select: {
				purchaseId: true,
				shares: { select: { equipment: { select: { name: true } } } }
			}
		}),
		db().equipmentEvent.findMany({
			where: { purchaseId: { in: purchaseIds } },
			select: { purchaseId: true, equipment: { select: { name: true } } }
		})
	]);
	for (const row of await present(rows)) {
		add(
			row.purchase?.id ?? null,
			row.targetKind === 'SELECTION' ? row.shares.map((share) => share.name) : [row.targetName]
		);
	}
	for (const value of values) {
		add(
			value.purchaseId,
			value.shares.map((share) => share.equipment.name)
		);
	}
	for (const event of events) add(event.purchaseId, [event.equipment.name]);
	return links;
}
