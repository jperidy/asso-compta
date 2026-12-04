<script lang="ts">
	import { niceTicks } from '#lib/domain/chart';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';

	interface Point {
		date: string;
		balanceCents: number;
	}

	let { points }: { points: Point[] } = $props();

	let width = $state(720);
	const height = 240;
	const left = 64;

	const year = $derived(Number(points.at(-1)!.date.slice(0, 4)));
	const dayOfYear = (date: string) =>
		(Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / 86_400_000;
	const current = $derived(points.filter((p) => p.date.startsWith(String(year))));
	const previous = $derived(points.filter((p) => p.date.startsWith(String(year - 1))));
	const values = $derived([...current, ...previous].map((p) => p.balanceCents / 100));
	const ticks = $derived(niceTicks(Math.min(0, ...values), Math.max(...values)));
	const x = (date: string) => left + (dayOfYear(date) / 365) * (width - left - 8);
	const y = (cents: number) =>
		12 + (1 - (cents / 100 - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * (height - 36);
	const path = (list: Point[]) =>
		list.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.balanceCents)}`).join('');
	const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact' });

	const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
	const endOfMonth = (list: Point[], month: string) =>
		list.filter((p) => p.date.slice(5, 7) === month).at(-1);
	const table = $derived(
		months.map((month) => ({
			month,
			current: endOfMonth(current, month),
			previous: endOfMonth(previous, month)
		}))
	);
</script>

<ul class="flex flex-wrap gap-4 text-sm">
	<li class="flex items-center gap-2">
		<span class="bg-primary h-0.5 w-6" aria-hidden="true"></span>{year}
	</li>
	<li class="flex items-center gap-2">
		<span class="border-muted w-6 border-t-2 border-dashed" aria-hidden="true"></span>{year - 1}
	</li>
</ul>
<div bind:clientWidth={width}>
	<svg
		viewBox="0 0 {width} {height}"
		class="w-full"
		role="img"
		aria-label="Trésorerie {year} comparée à {year -
			1} ; les valeurs sont dans le tableau ci-dessous"
	>
		{#each ticks as tick (tick)}
			<line x1={left} x2={width} y1={y(tick * 100)} y2={y(tick * 100)} class="stroke-line" />
			<text x={left - 8} y={y(tick * 100) + 4} text-anchor="end" class="fill-muted text-xs">
				{compact.format(tick)}
			</text>
		{/each}
		{#each months as month, index (month)}
			{#if width > 480 || index % 3 === 0}
				<text x={x(`${year}-${month}-01`)} y={height - 6} class="fill-muted text-xs">{month}</text>
			{/if}
		{/each}
		<path
			d={path(previous)}
			fill="none"
			class="stroke-muted"
			stroke-width="2"
			stroke-dasharray="5 4"
		/>
		<path d={path(current)} fill="none" class="stroke-primary" stroke-width="2" />
	</svg>
</div>
<details>
	<summary class="cursor-pointer font-medium">Voir la comparaison en tableau</summary>
	<table class="mt-2 w-full max-w-lg">
		<caption class="sr-only">Trésorerie en fin de mois, {year} et {year - 1}</caption>
		<thead>
			<tr>
				<th scope="col" class="text-left">Mois</th>
				<th scope="col" class="text-right">{year}</th>
				<th scope="col" class="text-right">{year - 1}</th>
			</tr>
		</thead>
		<tbody>
			{#each table as row (row.month)}
				<tr>
					<th scope="row" class="text-left font-normal">
						{row.month}
						{#if row.current}<span class="text-muted text-sm">
								(au {formatDate(row.current.date)})
							</span>{/if}
					</th>
					<td class="text-right tabular-nums">
						{row.current ? formatEuros(row.current.balanceCents) : '-'}
					</td>
					<td class="text-right tabular-nums">
						{row.previous ? formatEuros(row.previous.balanceCents) : '-'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</details>
