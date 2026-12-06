<script lang="ts">
	import { niceTicks, projectBalance, type Balance } from '#lib/domain/chart';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';
	import { useMounted } from './ui/mounted.svelte';
	import { fullControl } from './ui/styles';

	let { points }: { points: Balance[] } = $props();

	let width = $state(720);
	const height = 240;
	const left = 64;

	const latest = $derived(Number(points.at(-1)!.date.slice(0, 4)));
	const years = $derived(
		[...new Set(points.map((p) => Number(p.date.slice(0, 4))))].sort((a, b) => b - a)
	);
	const mounted = useMounted();
	let chosen = $state<number | null>(null);
	const year = $derived(chosen ?? latest);
	const dayOfYear = (date: string) =>
		(Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / 86_400_000;
	const current = $derived(points.filter((p) => p.date.startsWith(String(year))));
	const previous = $derived(points.filter((p) => p.date.startsWith(String(year - 1))));
	// Only the year in progress has days ahead of it
	const projection = $derived(
		year === latest ? projectBalance(points) : { points: [] as Balance[], years: [] as number[] }
	);
	// The first projected point is the last known one
	const ahead = $derived(projection.points.slice(1));
	const values = $derived([...current, ...previous, ...ahead].map((p) => p.balanceCents / 100));
	const ticks = $derived(niceTicks(Math.min(0, ...values), Math.max(...values)));
	const x = (date: string) => left + (dayOfYear(date) / 365) * (width - left - 8);
	const y = (cents: number) =>
		12 + (1 - (cents / 100 - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * (height - 36);
	const path = (list: Balance[]) =>
		list.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.balanceCents)}`).join('');
	const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact' });

	// The cursor is a day of the year, today by default
	let cursor = $state<number | null>(null);
	const day = $derived(cursor ?? (year === latest ? dayOfYear(points.at(-1)!.date) : 364));
	const at = (list: Balance[]) => list.find((p) => dayOfYear(p.date) === day);
	const shown = $derived({ current: at(current), ahead: at(ahead), previous: at(previous) });
	const label = $derived(
		formatDate(new Date(Date.UTC(year, 0, 1 + day)).toISOString().slice(0, 10)).slice(0, 5)
	);
	const clamp = (value: number) => Math.min(364, Math.max(0, value));

	function point(event: PointerEvent & { currentTarget: SVGElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		const position = ((event.clientX - box.left) / box.width) * width;
		cursor = clamp(Math.round(((position - left) / (width - left - 8)) * 365));
	}

	function move(event: KeyboardEvent) {
		const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: -30, PageDown: 30 }[event.key];
		if (!step) return;
		event.preventDefault();
		cursor = clamp(day + step);
	}

	const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
	const endOfMonth = (list: Balance[], month: string) =>
		list.filter((p) => p.date.slice(5, 7) === month).at(-1);
	const table = $derived(
		months.map((month) => ({
			month,
			current: endOfMonth(current, month),
			ahead: endOfMonth(ahead, month),
			previous: endOfMonth(previous, month)
		}))
	);
</script>

{#if mounted.current && years.length > 1}
	<label class="flex w-32 flex-col gap-1">
		<span class="font-medium">Année affichée</span>
		<select
			class={fullControl}
			value={year}
			onchange={(event) => {
				chosen = Number(event.currentTarget.value);
				cursor = null;
			}}
		>
			{#each years as option (option)}
				<option value={option}>{option}</option>
			{/each}
		</select>
	</label>
{/if}
<ul class="flex flex-wrap gap-4 text-sm">
	<li class="flex items-center gap-2">
		<span class="bg-primary h-0.5 w-6" aria-hidden="true"></span>{year}
	</li>
	{#if ahead.length}
		<li class="flex items-center gap-2">
			<span class="border-primary w-6 border-t-2 border-dotted" aria-hidden="true"></span>
			Projection (moyenne {projection.years.toReversed().join(', ')})
		</li>
	{/if}
	<li class="flex items-center gap-2">
		<span class="border-muted w-6 border-t-2 border-dashed" aria-hidden="true"></span>{year - 1}
	</li>
</ul>
<p class="flex flex-wrap gap-x-5 tabular-nums" aria-live="polite">
	<span class="text-muted">Au {label}</span>
	{#if shown.current}
		<span>{year} : <strong>{formatEuros(shown.current.balanceCents)}</strong></span>
	{:else if shown.ahead}
		<span>{year} projeté : <strong>{formatEuros(shown.ahead.balanceCents)}</strong></span>
	{/if}
	{#if shown.previous}
		<span>{year - 1} : <strong>{formatEuros(shown.previous.balanceCents)}</strong></span>
	{/if}
</p>
<!-- Focusable so that the arrow keys give the same values as the pointer -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	bind:clientWidth={width}
	role="group"
	aria-label="Comparaison de trésorerie, flèches gauche et droite pour lire les valeurs"
	tabindex="0"
	onkeydown={move}
>
	<ChartTip>
		<svg
			viewBox="0 0 {width} {height}"
			class="w-full touch-pan-y"
			aria-hidden="true"
			onpointermove={point}
			onpointerleave={() => (cursor = null)}
		>
			{#each ticks as tick (tick)}
				<line x1={left} x2={width} y1={y(tick * 100)} y2={y(tick * 100)} class="stroke-line" />
				<text x={left - 8} y={y(tick * 100) + 4} text-anchor="end" class="fill-muted text-xs">
					{compact.format(tick)}
				</text>
			{/each}
			{#each months as month, index (month)}
				{#if width > 480 || index % 3 === 0}
					<text x={x(`${year}-${month}-01`)} y={height - 6} class="fill-muted text-xs">
						{month}
					</text>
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
			<path
				d={path(projection.points)}
				fill="none"
				class="stroke-primary"
				stroke-width="2"
				stroke-dasharray="1 5"
				stroke-linecap="round"
			/>
			<line
				x1={left + (day / 365) * (width - left - 8)}
				x2={left + (day / 365) * (width - left - 8)}
				y1="12"
				y2={height - 24}
				class="stroke-muted"
			/>
			{#each [shown.previous, shown.current ?? shown.ahead] as dot, index (index)}
				{#if dot}
					<circle
						cx={x(dot.date)}
						cy={y(dot.balanceCents)}
						r="4"
						class={[index ? 'fill-primary' : 'fill-muted', 'stroke-white']}
						stroke-width="2"
					/>
				{/if}
			{/each}
			<rect
				x={left}
				y="12"
				width={Math.max(0, width - left)}
				height={height - 36}
				class="fill-transparent"
				data-tip={[
					`Au ${label}`,
					shown.current
						? `${year} : ${formatEuros(shown.current.balanceCents)}`
						: shown.ahead
							? `${year} projeté : ${formatEuros(shown.ahead.balanceCents)}`
							: '',
					shown.previous ? `${year - 1} : ${formatEuros(shown.previous.balanceCents)}` : ''
				]
					.filter(Boolean)
					.join('\n')}
			/>
		</svg>
	</ChartTip>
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
				{@const known = row.ahead ?? row.current}
				<tr>
					<th scope="row" class="text-left font-normal">
						{row.month}
						{#if known}
							<span class="text-muted text-sm">
								({row.ahead ? 'projeté au' : 'au'}
								{formatDate(known.date)})
							</span>
						{/if}
					</th>
					<td class="text-right tabular-nums">
						{known ? formatEuros(known.balanceCents) : '-'}
					</td>
					<td class="text-right tabular-nums">
						{row.previous ? formatEuros(row.previous.balanceCents) : '-'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</details>
