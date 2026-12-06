<script lang="ts">
	import { dateTicks, niceTicks } from '#lib/domain/chart';
	import { formatDate } from '#lib/domain/dates';
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';

	let { points }: { points: { date: string; balanceCents: number }[] } = $props();

	// Drawn at its displayed size so that the text stays readable on small screens
	let width = $state(720);
	const height = 240;
	const left = 64;
	const bottom = 24;
	const top = 12;

	let active = $state<number | null>(null);

	const values = $derived(points.map((p) => p.balanceCents / 100));
	const ticks = $derived(niceTicks(Math.min(0, ...values), Math.max(...values)));
	const x = (index: number) => left + (index / (points.length - 1)) * (width - left - 8);
	const y = (value: number) =>
		top + (1 - (value - ticks[0]!) / (ticks.at(-1)! - ticks[0]!)) * (height - top - bottom);
	const path = $derived(values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(''));
	const shown = $derived(points[active ?? points.length - 1]!);
	const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact' });
	const months = $derived(
		dateTicks(
			points.map((p) => p.date),
			Math.floor((width - left) / 64)
		)
	);
	const monthly = $derived(
		points.filter((p, i) => i === points.length - 1 || points[i + 1]!.date.endsWith('-01'))
	);

	function point(event: PointerEvent & { currentTarget: SVGElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		const position = ((event.clientX - box.left) / box.width) * width;
		const ratio = (position - left) / (width - left - 8);
		active = Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))));
	}

	function move(event: KeyboardEvent) {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		active = Math.min(points.length - 1, Math.max(0, (active ?? points.length - 1) + step));
	}
</script>

<p class="tabular-nums" aria-live="polite">
	<strong>{formatEuros(shown.balanceCents)}</strong>
	<span class="text-muted">au {formatDate(shown.date)}</span>
</p>
<!-- Focusable so that the arrow keys give the same values as the pointer -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	bind:clientWidth={width}
	role="group"
	aria-label="Courbe de trésorerie, flèches gauche et droite pour lire les valeurs"
	tabindex="0"
	onkeydown={move}
>
	<ChartTip>
		<svg
			viewBox="0 0 {width} {height}"
			class="w-full touch-pan-y"
			aria-hidden="true"
			onpointermove={point}
			onpointerleave={() => (active = null)}
		>
			{#each ticks as tick (tick)}
				<line x1={left} x2={width} y1={y(tick)} y2={y(tick)} class="stroke-line" />
				<text x={left - 8} y={y(tick) + 4} text-anchor="end" class="fill-muted text-xs">
					{compact.format(tick)}
				</text>
			{/each}
			{#each months as month (month.index)}
				<line
					x1={x(month.index)}
					x2={x(month.index)}
					y1={height - bottom}
					y2={height - bottom + 4}
					class="stroke-muted"
				/>
				<text
					x={x(month.index)}
					y={height - 6}
					text-anchor={x(month.index) > width - 28 ? 'end' : 'middle'}
					class="fill-muted text-xs"
				>
					{month.label}
				</text>
			{/each}
			<path d={path} fill="none" class="stroke-primary" stroke-width="2" stroke-linejoin="round" />
			{#if active !== null}
				<line x1={x(active)} x2={x(active)} y1={top} y2={height - bottom} class="stroke-muted" />
			{/if}
			<circle
				cx={x(active ?? points.length - 1)}
				cy={y(values[active ?? points.length - 1]!)}
				r="4"
				class="fill-primary stroke-white"
				stroke-width="2"
			/>
			<rect
				x={left}
				y={top}
				width={Math.max(0, width - left)}
				height={height - top - bottom}
				class="fill-transparent"
				data-tip={`${formatDate(shown.date)}\n${formatEuros(shown.balanceCents)}`}
			/>
		</svg>
	</ChartTip>
</div>
<details>
	<summary class="cursor-pointer font-medium">Voir les soldes en tableau</summary>
	<table class="mt-2 w-full max-w-sm">
		<caption class="sr-only">Trésorerie en fin de mois</caption>
		<thead>
			<tr>
				<th scope="col" class="text-left">Date</th><th scope="col" class="text-right">Solde</th>
			</tr>
		</thead>
		<tbody>
			{#each monthly as row (row.date)}
				<tr>
					<td>{formatDate(row.date)}</td>
					<td class="text-right tabular-nums">{formatEuros(row.balanceCents)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</details>
