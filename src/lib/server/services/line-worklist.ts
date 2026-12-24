import { db } from '../db';

export type LineKind = 'asset' | 'charge';

export interface WorkLine {
	position: number;
	label: string;
	categoryId: number;
	category: string;
	amountCents: number;
	kind: LineKind;
	status: 'todo' | 'partial' | 'done';
	/** What is already put on equipment from this line */
	doneCents: number;
	/** Where it went, to show and to open */
	targets: { name: string; href: string }[];
	/** The page which edits what is attached, for a value; a cost is edited from the page of each part */
	editHref: string | null;
}

/**
 * The lines of an expense which can be put on equipment, each with how far it got. A value is matched to
 * the line of the same amount (lines are rewritten by a new split, so no link is kept between them); an
 * allocation covers a nature of expense, which its lines share in order.
 */
export async function lineWorklist(purchaseId: number) {
	const purchase = await db().purchase.findUnique({
		where: { id: purchaseId },
		include: {
			category: true,
			lines: { include: { category: true }, orderBy: { position: 'asc' } }
		}
	});
	if (!purchase) return null;
	const lines = purchase.lines.length
		? purchase.lines.map((line) => ({
				position: line.position,
				label: line.label,
				category: line.category,
				amountCents: line.amountCents
			}))
		: [
				{
					position: 1,
					label: purchase.label,
					category: purchase.category,
					amountCents: purchase.amountCents
				}
			];
	const [values, allocations] = await Promise.all([
		db().assetLine.findMany({
			where: { purchaseId },
			include: { shares: { include: { equipment: { select: { id: true, name: true } } } } },
			orderBy: { id: 'asc' }
		}),
		db().costAllocation.findMany({
			where: { purchaseId },
			include: { shares: { include: { equipment: { select: { name: true } } } } },
			orderBy: { id: 'asc' }
		})
	]);
	const unused = [...values];
	const pool = new Map<number, number>();
	for (const allocation of allocations) {
		pool.set(
			allocation.categoryId,
			(pool.get(allocation.categoryId) ?? 0) + allocation.amountCents
		);
	}
	const labels = await targetNames(allocations);
	/** What each allocation still has to give to the next lines of its nature, in order */
	const rest = new Map(allocations.map((allocation) => [allocation.id, allocation.amountCents]));
	/** An allocation of exactly the amount of a line is that line's; the others fill the rest in order */
	const claimed = new Map<number, (typeof allocations)[number]>();
	for (const line of lines) {
		const { category } = line;
		if (category.isAsset || !(category.onEquipment && category.kind === 'EXPENSE')) continue;
		const exact = allocations.find(
			(allocation) =>
				allocation.categoryId === category.id &&
				allocation.amountCents === line.amountCents &&
				![...claimed.values()].includes(allocation)
		);
		if (exact) {
			claimed.set(line.position, exact);
			rest.set(exact.id, 0);
		}
	}
	const work: WorkLine[] = [];
	for (const line of lines) {
		const { category } = line;
		if (!category.isAsset && !(category.onEquipment && category.kind === 'EXPENSE')) continue;
		const base = {
			position: line.position,
			label: line.label || purchase.label,
			categoryId: category.id,
			category: category.label,
			amountCents: line.amountCents
		};
		if (category.isAsset) {
			const at = unused.findIndex((value) => value.amountCents === line.amountCents);
			const value = at >= 0 ? unused.splice(at, 1)[0] : undefined;
			work.push({
				...base,
				kind: 'asset',
				status: value ? 'done' : 'todo',
				doneCents: value ? value.amountCents : 0,
				editHref: value ? `/inventaire/valeurs/${value.id}` : null,
				targets: value
					? value.shares.length
						? value.shares.map((share) => ({
								name: share.equipment.name,
								href: `/inventaire/${share.equipment.id}`
							}))
						: [{ name: 'Valeur sans équipement', href: `/inventaire/valeurs/${value.id}` }]
					: []
			});
			continue;
		}
		const left = pool.get(category.id) ?? 0;
		const taken =
			Math.sign(left) === Math.sign(line.amountCents)
				? Math.sign(left) * Math.min(Math.abs(left), Math.abs(line.amountCents))
				: 0;
		pool.set(category.id, left - taken);
		// Only the allocations which cover this line, not every one of the same nature
		const used: typeof allocations = [];
		const own = claimed.get(line.position);
		if (own) used.push(own);
		let wanted = own ? 0 : taken;
		for (const allocation of allocations) {
			if (wanted === 0) break;
			if (allocation.categoryId !== category.id) continue;
			const have = rest.get(allocation.id) ?? 0;
			if (have === 0 || Math.sign(have) !== Math.sign(wanted)) continue;
			const part = Math.sign(have) * Math.min(Math.abs(have), Math.abs(wanted));
			rest.set(allocation.id, have - part);
			wanted -= part;
			used.push(allocation);
		}
		work.push({
			...base,
			kind: 'charge',
			status: taken === 0 ? 'todo' : taken === line.amountCents ? 'done' : 'partial',
			doneCents: taken,
			editHref: used.length === 1 ? `/inventaire/affectations/${used[0]!.id}/modifier` : null,
			targets: used.map((allocation) => ({
				name: labels.get(allocation.id) ?? 'Rattachement',
				href: `/inventaire/affectations/${allocation.id}`
			}))
		});
	}
	return {
		lines: work,
		treated: work.filter((line) => line.status === 'done').length,
		/** Values of this expense which match none of its lines (typed with another amount) */
		otherValues: unused.map((value) => ({
			id: value.id,
			label: value.label,
			amountCents: value.amountCents
		}))
	};
}

async function targetNames(
	allocations: {
		id: number;
		targetKind: string;
		targetId: number;
		shares: { equipment: { name: string } }[];
	}[]
) {
	const names = new Map<number, string>();
	if (!allocations.length) return names;
	const [equipment, assemblies, fleets, families] = await Promise.all([
		db().equipment.findMany({ select: { id: true, name: true } }),
		db().assembly.findMany({ select: { id: true, name: true } }),
		db().fleet.findMany({ select: { id: true, name: true } }),
		db().equipmentCategory.findMany({ select: { id: true, name: true } })
	]);
	const by: Record<string, Map<number, string>> = {
		EQUIPMENT: new Map(equipment.map((e) => [e.id, e.name])),
		ASSEMBLY: new Map(assemblies.map((e) => [e.id, e.name])),
		FLEET: new Map(fleets.map((e) => [e.id, e.name])),
		CATEGORY: new Map(families.map((e) => [e.id, e.name]))
	};
	for (const allocation of allocations) {
		names.set(
			allocation.id,
			allocation.targetKind === 'SELECTION'
				? allocation.shares.map((share) => share.equipment.name).join(', ')
				: (by[allocation.targetKind]?.get(allocation.targetId) ?? 'Cible supprimée')
		);
	}
	return names;
}

/** The first line after this one which still has something to do, for « Enregistrer et passer à la suite » */
export async function nextTodo(purchaseId: number, afterPosition: number) {
	const list = await lineWorklist(purchaseId);
	if (!list) return null;
	const todo = list.lines.filter((line) => line.status !== 'done');
	return todo.find((line) => line.position > afterPosition) ?? todo[0] ?? null;
}
