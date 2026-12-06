export interface RevenueRow {
	date: string;
	reference: string;
	designation: string;
	productType: string;
	accountCode: string;
	amountCents: number;
}

export interface Group {
	key: string;
	totalCents: number;
	count: number;
}

export function groupRevenue(rows: RevenueRow[], key: (row: RevenueRow) => string): Group[] {
	const groups = new Map<string, Group>();
	for (const row of rows) {
		const name = key(row);
		const group = groups.get(name) ?? { key: name, totalCents: 0, count: 0 };
		group.totalCents += row.amountCents;
		group.count++;
		groups.set(name, group);
	}
	return [...groups.values()].sort(
		(a, b) => b.totalCents - a.totalCents || a.key.localeCompare(b.key, 'fr')
	);
}

export interface Matrix {
	months: string[];
	types: string[];
	cells: Map<string, number>;
	monthTotals: Map<string, number>;
	typeTotals: Map<string, number>;
}

export function monthlyByType(rows: RevenueRow[]): Matrix {
	const cells = new Map<string, number>();
	const monthTotals = new Map<string, number>();
	const typeTotals = new Map<string, number>();
	for (const row of rows) {
		const month = row.date.slice(0, 7);
		cells.set(
			`${month}|${row.productType}`,
			(cells.get(`${month}|${row.productType}`) ?? 0) + row.amountCents
		);
		monthTotals.set(month, (monthTotals.get(month) ?? 0) + row.amountCents);
		typeTotals.set(row.productType, (typeTotals.get(row.productType) ?? 0) + row.amountCents);
	}
	return {
		months: [...monthTotals.keys()].sort(),
		types: [...typeTotals.entries()].sort((a, b) => b[1] - a[1]).map(([type]) => type),
		cells,
		monthTotals,
		typeTotals
	};
}
