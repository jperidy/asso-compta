<script lang="ts">
	import { forecastCurve, niceTicks, smoothPath, yearCurve, type Balance } from '#lib/domain/chart';
	import type { CurvePoint } from '#lib/domain/chart';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';
	import { useMounted } from './ui/mounted.svelte';
	import { button } from './ui/styles';

	interface Props {
		points: Balance[];
		/** Years drawn, chosen among those of the history */
		chosen: number[];
		/** The balance expected on 31 December of the year in progress */
		endCents: number | null;
		/** Kept in the address when the choice changes */
		keep: Record<string, string | number>;
	}

	let { points, chosen, endCents, keep }: Props = $props();

	const mounted = useMounted();
	// What is ticked is what is drawn; the server's choice only serves until the first click
	let selected = $derived(chosen);

	// Colours follow the age of a year, so that unticking one does not repaint the others
	const colours = [
		{ stroke: 'stroke-[#2a78d6]', fill: 'fill-[#2a78d6]', swatch: 'bg-[#2a78d6]' },
		{ stroke: 'stroke-[#eda100]', fill: 'fill-[#eda100]', swatch: 'bg-[#eda100]' },
		{ stroke: 'stroke-[#008300]', fill: 'fill-[#008300]', swatch: 'bg-[#008300]' },
		{ stroke: 'stroke-[#4a3aa7]', fill: 'fill-[#4a3aa7]', swatch: 'bg-[#4a3aa7]' },
		{ stroke: 'stroke-[#e34948]', fill: 'fill-[#e34948]', swatch: 'bg-[#e34948]' },
		{ stroke: 'stroke-[#1baf7a]', fill: 'fill-[#1baf7a]', swatch: 'bg-[#1baf7a]' },
		{ stroke: 'stroke-slate-500', fill: 'fill-slate-500', swatch: 'bg-slate-500' }
	];

	// Drawn at its displayed size so that the text stays readable on small screens
	let width = $state(720);
	const height = 300;
	const left = 56;

	const latest = $derived(Number(points.at(-1)!.date.slice(0, 4)));
	const years = $derived(
		[...new Set(points.map((p) => Number(p.date.slice(0, 4))))].sort((a, b) => b - a)
	);
	const colour = (year: number) => colours[Math.min(latest - year, colours.length - 1)]!;
	const series = $derived(
		years
			.filter((year) => selected.includes(year))
			.map((year) => ({ year, points: yearCurve(points, year) }))
	);
	const ahead = $derived(
		endCents !== null && selected.includes(latest) ? forecastCurve(points, endCents) : []
	);
	const values = $derived(
		[...series.flatMap((s) => s.points), ...ahead].map((p) => p.balanceCents / 100)
	);
	const ticks = $derived(niceTicks(Math.min(0, ...values), Math.max(0, ...values)));
	// The names of the curves are written at their right end
	const right = $derived(width > 480 ? 84 : 8);
	const x = (position: number) => left + (position / 12) * (width - left - right);
	const y = (cents: number) =>
		12 + (1 - (cents / 100 - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * (height - 36);
	const path = (list: CurvePoint[]) =>
		smoothPath(list.map((p) => [x(p.x), y(p.balanceCents)] as [number, number]));
	const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact' });
	const months = 'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'.split(' ');

	/** Names at the right end, pushed apart when two curves finish close to each other */
	const ends = $derived.by(() => {
		const list = series
			.map(({ year, points: own }) => {
				const projected = year === latest && ahead.length;
				const end = projected ? ahead.at(-1)! : own.at(-1)!;
				return { year, text: `${year}${projected ? ' prévu' : ''}`, at: y(end.balanceCents) };
			})
			.sort((a, b) => a.at - b.at);
		let previous = -Infinity;
		return list.map((item) => {
			previous = Math.max(item.at, previous + 14);
			return { ...item, at: previous };
		});
	});

	const tip = (year: number, point: CurvePoint, projected = false) =>
		`${year}${projected ? ' (prévision)' : ''}, au ${formatDate(point.date)}\n${formatEuros(point.balanceCents)}`;
	const at = (list: CurvePoint[], column: number) =>
		list.find((p) => (column === 0 ? p.x === 0 : p.x > column - 1 && p.x <= column));
	const columns = Array.from({ length: 13 }, (_, i) => i);
</script>

<!-- The browser must not tick boxes back on its own: they would disagree with the curves -->
<form method="GET" autocomplete="off" class="flex flex-wrap items-end gap-4 print:hidden">
	{#each Object.entries(keep) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	<fieldset class="flex flex-wrap items-center gap-x-4 gap-y-2">
		<legend class="mb-1 font-medium">Années affichées</legend>
		{#each years as year (year)}
			<label class="flex min-h-11 items-center gap-2">
				<input type="checkbox" name="courbe" value={year} bind:group={selected} class="size-5" />
				<span class={['size-3 rounded-sm', colour(year).swatch]} aria-hidden="true"></span>
				<span class={[year === latest && 'font-bold']}>{year}</span>
			</label>
		{/each}
	</fieldset>
	{#if !mounted.current}<button class="{button} bg-white">Afficher les années</button>{/if}
</form>

<div bind:clientWidth={width}>
	<ChartTip>
		<svg
			viewBox="0 0 {width} {height}"
			class="w-full [print-color-adjust:exact]"
			role="img"
			aria-label="Solde des comptes au fil de l’année, une courbe par année : {series
				.map((s) => s.year)
				.join(', ')}. Les montants sont dans le tableau qui suit."
		>
			{#each ticks as tick (tick)}
				<line
					x1={left}
					x2={width - right}
					y1={y(tick * 100)}
					y2={y(tick * 100)}
					class="stroke-line"
				/>
				<text x={left - 8} y={y(tick * 100) + 4} text-anchor="end" class="fill-muted text-xs">
					{compact.format(tick)}
				</text>
			{/each}
			{#each months as month, index (month)}
				{#if width > 560 || index % 3 === 0}
					<text x={x(index + 0.5)} y={height - 6} text-anchor="middle" class="fill-muted text-xs">
						{month}
					</text>
				{/if}
			{/each}
			<!-- The year in progress is drawn last, on top of the others -->
			{#each series.toReversed() as { year, points: own } (year)}
				<path
					d={path(own)}
					fill="none"
					class={colour(year).stroke}
					stroke-width={year === latest ? 5 : 2}
					stroke-linecap="round"
					data-year={year}
				/>
				{#each own as point (point.date)}
					<circle
						cx={x(point.x)}
						cy={y(point.balanceCents)}
						r="10"
						class="fill-transparent"
						data-tip={tip(year, point)}
					/>
				{/each}
			{/each}
			{#if ahead.length}
				{@const today = ahead[0]!}
				{@const end = ahead.at(-1)!}
				<path
					d={path(ahead)}
					fill="none"
					class={colour(latest).stroke}
					stroke-width="5"
					stroke-dasharray="2 9"
					stroke-linecap="round"
				/>
				<circle
					cx={x(today.x)}
					cy={y(today.balanceCents)}
					r="6"
					class={[colour(latest).fill, 'stroke-white']}
					stroke-width="2"
				/>
				<circle
					cx={x(end.x)}
					cy={y(end.balanceCents)}
					r="6"
					class={['fill-white', colour(latest).stroke]}
					stroke-width="3"
				/>
				{#each ahead.slice(1) as point (point.date)}
					<circle
						cx={x(point.x)}
						cy={y(point.balanceCents)}
						r="10"
						class="fill-transparent"
						data-tip={tip(latest, point, true)}
					/>
				{/each}
			{/if}
			{#if right > 8}
				{#each ends as end (end.year)}
					<text
						x={width - right + 10}
						y={end.at + 4}
						class={['fill-ink text-xs', end.year === latest && 'font-bold']}
					>
						{end.text}
					</text>
				{/each}
			{/if}
		</svg>
	</ChartTip>
</div>
{#if ahead.length}
	<p class="text-muted text-sm">En pointillé : la prévision jusqu’au 31 décembre {latest}.</p>
{/if}
<details>
	<summary class="cursor-pointer font-medium">Voir les soldes en tableau</summary>
	<!-- Focusable so that the keyboard can scroll it on a small screen -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="relative overflow-x-auto" role="region" aria-label="Soldes par année" tabindex="0">
		<table class="mt-2 w-full max-w-3xl text-sm">
			<caption class="sr-only">Solde des comptes en fin de mois, par année</caption>
			<thead>
				<tr class="border-line border-b">
					<th scope="col" class="text-left">Date</th>
					{#each series as { year } (year)}
						<th scope="col" class="px-2 text-right">{year}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each columns as column (column)}
					<tr class="border-line border-b">
						<th scope="row" class="py-1 text-left font-normal whitespace-nowrap">
							{column === 0 ? '1er janvier' : `Fin ${months[column - 1]}`}
						</th>
						{#each series as { year, points: own } (year)}
							{@const projected = year === latest ? at(ahead.slice(1), column) : undefined}
							{@const known = projected ?? at(own, column)}
							<td class="px-2 text-right whitespace-nowrap tabular-nums">
								{known ? formatEuros(known.balanceCents) : '—'}
								{#if projected}<span class="text-muted">(prévu)</span>{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</details>
