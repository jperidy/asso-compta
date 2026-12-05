export function niceTicks(min: number, max: number, count = 4) {
	const span = max - min || Math.abs(max) || 1;
	const rough = span / count;
	const magnitude = 10 ** Math.floor(Math.log10(rough));
	const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!;
	const first = Math.floor(min / step) * step;
	const ticks = [first];
	while (ticks.at(-1)! < max || ticks.length < 2) ticks.push(ticks.at(-1)! + step);
	return ticks;
}

const monthNames = [
	'janv.',
	'févr.',
	'mars',
	'avr.',
	'mai',
	'juin',
	'juil.',
	'août',
	'sept.',
	'oct.',
	'nov.',
	'déc.'
];

/** Labels for a daily axis: the shortest regular step that fits in `max` labels */
export function dateTicks(dates: string[], max: number) {
	const starts = dates.flatMap((date, index) => {
		if (!date.endsWith('-01')) return [];
		const year = Number(date.slice(0, 4));
		const month = Number(date.slice(5, 7));
		return [{ index, year, month, count: year * 12 + month - 1 }];
	});
	for (let step = 1; ; step = step < 3 ? step + 1 : step < 12 ? step * 2 : step + 12) {
		const kept = starts.filter((s) => s.count % step === 0);
		if (kept.length <= Math.max(1, max)) {
			return kept.map((s) => ({
				index: s.index,
				label: s.month === 1 ? String(s.year) : monthNames[s.month - 1]!
			}));
		}
	}
}

export interface Balance {
	date: string;
	balanceCents: number;
}

const inYear = (year: number, date: string) =>
	`${year}${date.slice(4) === '-02-29' ? '-02-28' : date.slice(4)}`;

/** Extends a daily history to 31 December with what past years did, on average, over those days */
export function projectBalance(history: Balance[], years = 3) {
	const last = history.at(-1);
	if (!last) return { points: [] as Balance[], years: [] as number[] };
	const known = new Map(history.map((point) => [point.date, point.balanceCents]));
	const year = Number(last.date.slice(0, 4));
	const used = Array.from({ length: years }, (_, i) => year - 1 - i).filter(
		(y) => known.has(inYear(y, last.date)) && known.has(`${y}-12-31`)
	);
	const points: Balance[] = [];
	if (!used.length) return { points, years: used };
	for (let time = Date.parse(last.date); ; time += 86_400_000) {
		const date = new Date(time).toISOString().slice(0, 10);
		if (!date.startsWith(String(year))) return { points, years: used };
		const change = used.reduce(
			(sum, y) => sum + known.get(inYear(y, date))! - known.get(inYear(y, last.date))!,
			0
		);
		points.push({ date, balanceCents: last.balanceCents + Math.round(change / used.length) });
	}
}
