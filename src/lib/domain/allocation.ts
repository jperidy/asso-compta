import { splitByWeights, splitCents } from './inventory';

export type AllocationKind = 'EQUIPMENT' | 'ASSEMBLY' | 'FLEET' | 'CATEGORY';
export type SpreadMode = 'equal' | 'value' | 'free';

export const kindNames: Record<AllocationKind, string> = {
	EQUIPMENT: 'Matériel',
	ASSEMBLY: 'Ensemble',
	FLEET: 'Flotte',
	CATEGORY: 'Famille'
};

/** What is left of the lines of a nature once the allocations are taken out; the sign is the lines' */
export const remainingCents = (linesCents: number, allocatedCents: number) =>
	linesCents - allocatedCents;

/** Why this amount cannot be allocated, or null: same sign as what is left, and no more of it */
export function allocationProblem(amountCents: number, remaining: number) {
	if (!Number.isInteger(amountCents) || amountCents === 0) return 'Indiquez un montant à affecter.';
	if (remaining === 0) return 'Cette dépense est déjà entièrement affectée.';
	if (Math.sign(amountCents) !== Math.sign(remaining)) {
		return 'Le montant affecté doit avoir le même sens que la dépense.';
	}
	if (Math.abs(amountCents) > Math.abs(remaining)) {
		return 'Le montant dépasse ce qui reste à affecter sur cette dépense.';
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
	CATEGORY: 'c'
};

/** `e12` a record, `a3` an ensemble, `f1` a fleet, `c2` a family */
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

export interface CostRow {
	key: string;
	label: string;
	depth: number;
	href: string;
	cents: number;
}

export interface CostNode {
	key: string;
	label: string;
	href: string;
	/** What is put on this very node: a record's own cost */
	ownCents: number;
	children: CostNode[];
}

/** The tree flattened for display, each node adding up everything below it; empty branches are left out */
export function costRows(nodes: CostNode[], depth = 0): CostRow[] {
	const rows: CostRow[] = [];
	for (const node of nodes) {
		const below = costRows(node.children, depth + 1);
		const cents =
			node.ownCents + below.filter((r) => r.depth === depth + 1).reduce((s, r) => s + r.cents, 0);
		if (cents === 0 && below.length === 0) continue;
		rows.push({ key: node.key, label: node.label, depth, href: node.href, cents }, ...below);
	}
	return rows;
}
