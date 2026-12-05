const plain = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLocaleLowerCase('fr');

export const funderWords = (patterns: string) =>
	patterns
		.split(/[,\n]/)
		.map((word) => plain(word.trim()))
		.filter(Boolean);

/** The first funder one of whose words appears in the bank label */
export function funderOf<Funder extends { patterns: string }>(label: string, funders: Funder[]) {
	const text = plain(label);
	return funders.find((funder) => funderWords(funder.patterns).some((word) => text.includes(word)));
}

export interface Subsidy {
	date: string;
	label: string;
	amountCents: number;
	investment: boolean;
}

export interface FundingRow {
	id: number | null;
	name: string;
	/** One amount per year, in the order asked */
	cents: number[];
}

/**
 * Who gave what, year by year. A year still running also shows what is expected but not yet
 * received, which nobody can be named for.
 */
export function funding(
	subsidies: Subsidy[],
	funders: { id: number; name: string; patterns: string }[],
	years: number[],
	forecast?: { year: number; cents: number }
) {
	const empty = () => years.map(() => 0);
	const rows = new Map<number | null, FundingRow>(
		[...funders, { id: null, name: 'Non identifié' }].map(({ id, name }) => [
			id,
			{ id, name, cents: empty() }
		])
	);
	const investment = empty();
	for (const subsidy of subsidies) {
		const index = years.indexOf(Number(subsidy.date.slice(0, 4)));
		if (index < 0) continue;
		const id = funderOf(subsidy.label, funders)?.id ?? null;
		rows.get(id)!.cents[index]! += subsidy.amountCents;
		if (subsidy.investment) investment[index]! += subsidy.amountCents;
	}
	const received = years.map((_, i) => [...rows.values()].reduce((s, r) => s + r.cents[i]!, 0));
	const expected = years.map((year, i) =>
		year === forecast?.year ? Math.max(0, forecast.cents - received[i]!) : 0
	);
	return {
		rows: [...rows.values()].filter((row) => row.cents.some(Boolean)),
		investment,
		expected,
		totals: received.map((cents, i) => cents + expected[i]!)
	};
}
