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

export interface CurvePoint extends Balance {
	/** Months gone since 1 January: 0 is the balance brought forward, 12 the last day */
	x: number;
}

export function monthPosition(date: string) {
	const [year, month, day] = date.split('-').map(Number) as [number, number, number];
	return month - 1 + day / new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The balance brought into a year, at the end of each of its months, and on its last known day */
export function yearCurve(history: Balance[], year: number): CurvePoint[] {
	const before = history.find((point) => point.date === `${year - 1}-12-31`);
	const own = history.filter((point) => point.date.startsWith(`${year}-`));
	const ends = own.filter(
		(point, index) => own[index + 1]?.date.slice(0, 7) !== point.date.slice(0, 7)
	);
	return [
		...(before ? [{ ...before, x: 0 }] : []),
		...ends.map((point) => ({ ...point, x: monthPosition(point.date) }))
	];
}

/**
 * The way to 31 December: the shape past years had, tilted so that it ends where the forecast
 * says. A straight line when no past year gives a shape.
 */
export function forecastCurve(history: Balance[], endCents: number): CurvePoint[] {
	const last = history.at(-1);
	if (!last) return [];
	const year = Number(last.date.slice(0, 4));
	const shape = projectBalance(history).points;
	const end = shape.at(-1) ?? { date: `${year}-12-31`, balanceCents: last.balanceCents };
	const start = monthPosition(last.date);
	const tilted = yearCurve(shape.length ? shape : [last, end], year).map((point) => ({
		...point,
		balanceCents:
			point.balanceCents +
			Math.round(((endCents - end.balanceCents) * (point.x - start)) / Math.max(12 - start, 1 / 31))
	}));
	const rest = tilted.filter((point) => point.x > start);
	return [{ ...last, x: start }, ...rest];
}

/**
 * A rounded line through the points that never goes beyond them (monotone cubic interpolation,
 * Fritsch and Carlson, SIAM J. Numer. Anal. 17, 1980): a balance must not seem to dip where it
 * did not.
 */
export function smoothPath(points: [number, number][]) {
	if (!points.length) return '';
	const slopes = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0] || 1));
	const tangents = points.map((_, i) => {
		const before = slopes[i - 1];
		const after = slopes[i];
		if (before === undefined || after === undefined) return before ?? after ?? 0;
		return before * after <= 0 ? 0 : (before + after) / 2;
	});
	for (const [i, slope] of slopes.entries()) {
		if (!slope) {
			tangents[i] = tangents[i + 1] = 0;
			continue;
		}
		const a = tangents[i]! / slope;
		const b = tangents[i + 1]! / slope;
		const size = Math.hypot(a, b);
		if (size > 3) {
			tangents[i] = (3 / size) * a * slope;
			tangents[i + 1] = (3 / size) * b * slope;
		}
	}
	const round = (n: number) => Math.round(n * 10) / 10;
	return points.slice(1).reduce(
		(path, [x, y], i) => {
			const [x0, y0] = points[i]!;
			const third = (x - x0) / 3;
			return `${path}C${round(x0 + third)},${round(y0 + tangents[i]! * third)} ${round(x - third)},${round(y - tangents[i + 1]! * third)} ${round(x)},${round(y)}`;
		},
		`M${round(points[0]![0])},${round(points[0]![1])}`
	);
}
