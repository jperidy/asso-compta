import { splitByWeights, splitCents } from './inventory';

export type AllocationKind = 'EQUIPMENT' | 'ASSEMBLY' | 'FLEET' | 'CATEGORY' | 'SELECTION';
export type SpreadMode = 'equal' | 'value' | 'free';

export const kindNames: Record<AllocationKind, string> = {
	EQUIPMENT: 'Matériel',
	ASSEMBLY: 'Ensemble',
	FLEET: 'Parc',
	CATEGORY: 'Famille',
	SELECTION: 'Sélection'
};

/** What is left of the lines of a nature once the allocations are taken out; the sign is the lines' */
export const remainingCents = (linesCents: number, allocatedCents: number) =>
	linesCents - allocatedCents;

/** Why this amount cannot be allocated, or null: same sign as what is left, and no more of it */
export function allocationProblem(amountCents: number, remaining: number) {
	if (!Number.isInteger(amountCents) || amountCents === 0)
		return 'Indiquez un montant à rattacher.';
	if (remaining === 0) return 'Cette dépense est déjà entièrement rattachée.';
	if (Math.sign(amountCents) !== Math.sign(remaining)) {
		return 'Le montant rattaché doit avoir le même sens que la dépense.';
	}
	if (Math.abs(amountCents) > Math.abs(remaining)) {
		return 'Le montant dépasse ce qui reste à rattacher sur cette dépense.';
	}
	return null;
}

export interface Member {
	id: number;
	/** Value of the record, which weighs its share when spreading by value */
	valueCents: number;
}

/** Shares of an amount among records, in the order given; a free spread is checked, not computed */
export function spread(amountCents: number, members: Member[], mode: SpreadMode) {
	if (mode === 'value' && members.some((member) => member.valueCents > 0)) {
		const weights = members.map((member) => Math.max(member.valueCents, 0));
		return new Map(
			members.map((member, i) => [member.id, splitByWeights(amountCents, weights)[i]!])
		);
	}
	const parts = splitCents(amountCents, members.length);
	return new Map(members.map((member, i) => [member.id, parts[i]!]));
}

/** Why a typed spread is not right, or null */
export function spreadProblem(amountCents: number, shares: Map<number, number>) {
	let total = 0;
	for (const cents of shares.values()) total += cents;
	if (total !== amountCents) {
		return total > amountCents
			? 'Les montants dépassent le total à répartir.'
			: 'Les montants n’atteignent pas le total à répartir.';
	}
	return null;
}

const prefixes: Record<AllocationKind, string> = {
	EQUIPMENT: 'e',
	ASSEMBLY: 'a',
	FLEET: 'f',
	CATEGORY: 'c',
	SELECTION: 's'
};

/** `e12` a record, `a3` an ensemble, `f1` a fleet, `c2` a family, `s0` a free selection of records */
export const targetKey = (kind: AllocationKind, id: number) => `${prefixes[kind]}${id}`;

export function readTarget(key: string) {
	const found = (Object.keys(prefixes) as AllocationKind[]).find(
		(kind) => key.startsWith(prefixes[kind]) && /^\d+$/.test(key.slice(1))
	);
	return found ? { kind: found, id: Number(key.slice(1)) } : null;
}

/** The first date of the work or the period an expense covers: it, rather than the invoice, dates the cost */
export const costDate = (invoiceDate: string, serviceStarts: string[]) =>
	serviceStarts.filter(Boolean).sort()[0] ?? invoiceDate;

export interface Figures {
	/** What the record cost to buy */
	purchaseCents: number;
	/** What is left of it once depreciated */
	netCents: number;
	/** Running costs of the fiscal year: allocated expenses and costs noted in the journal */
	costCents: number;
}

export const noFigures: Figures = { purchaseCents: 0, netCents: 0, costCents: 0 };

export interface CostRow extends Figures {
	key: string;
	label: string;
	depth: number;
	href: string;
}

export interface CostNode {
	key: string;
	label: string;
	href: string;
	/** What belongs to this very node: a record's own figures */
	own: Figures;
	children: CostNode[];
}

const add = (a: Figures, b: Figures): Figures => ({
	purchaseCents: a.purchaseCents + b.purchaseCents,
	netCents: a.netCents + b.netCents,
	costCents: a.costCents + b.costCents
});

/** The tree flattened for display, each node adding up everything below it; empty branches are left out */
export function costRows(nodes: CostNode[], depth = 0): CostRow[] {
	const rows: CostRow[] = [];
	for (const node of nodes) {
		const below = costRows(node.children, depth + 1);
		const figures = below
			.filter((row) => row.depth === depth + 1)
			.reduce<Figures>((sum, row) => add(sum, row), node.own);
		const empty = figures.purchaseCents === 0 && figures.netCents === 0 && figures.costCents === 0;
		if (empty && below.length === 0) continue;
		rows.push({ key: node.key, label: node.label, depth, href: node.href, ...figures }, ...below);
	}
	return rows;
}

/** Where to work on a line of an expense: the value form for an immobilisation, the allocation form for a charge */
export const lineHref = (
	purchaseId: number,
	line: { kind: 'asset' | 'charge'; position: number; categoryId: number }
) =>
	line.kind === 'asset'
		? `/inventaire/valeurs/nouvelle?depense=${purchaseId}&ligne=${line.position}`
		: `/inventaire/affectations/nouvelle?depense=${purchaseId}&categorie=${line.categoryId}&ligne=${line.position}`;
