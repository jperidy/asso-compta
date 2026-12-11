export interface Snapshot {
	amounts: { lineId: number; amountCents: number }[];
	variables: { name: string; valueHundredths: number; unit: string }[];
}

export const parseSnapshot = (text: string): Snapshot => {
	const parsed = JSON.parse(text) as Partial<Snapshot>;
	return { amounts: parsed.amounts ?? [], variables: parsed.variables ?? [] };
};

export interface Difference {
	lineId: number;
	frozenCents: number;
	currentCents: number;
	deltaCents: number;
}

/** What changed in the budget since a version was frozen, lines left alone left out */
export function differences(
	frozen: Snapshot['amounts'],
	current: Snapshot['amounts']
): Difference[] {
	const before = new Map(frozen.map((row) => [row.lineId, row.amountCents]));
	const after = new Map(current.map((row) => [row.lineId, row.amountCents]));
	return [...new Set([...before.keys(), ...after.keys()])]
		.map((lineId) => {
			const frozenCents = before.get(lineId) ?? 0;
			const currentCents = after.get(lineId) ?? 0;
			return { lineId, frozenCents, currentCents, deltaCents: currentCents - frozenCents };
		})
		.filter((row) => row.deltaCents !== 0)
		.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
}
