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
