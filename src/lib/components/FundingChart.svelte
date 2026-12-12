<script lang="ts">
	import YearBars from './YearBars.svelte';
	import type { funding } from '#lib/domain/funders';
	import { formatEuros } from '#lib/domain/money';

	interface Props {
		data: ReturnType<typeof funding>;
		funderIds: number[];
		years: { year: number; forecast: boolean; partial: boolean }[];
	}

	let { data, funderIds, years }: Props = $props();

	// Checked for colour blindness in this order; further funders share the grey
	const palette = [
		{ fill: 'fill-[#2a78d6]', swatch: 'bg-[#2a78d6]' },
		{ fill: 'fill-[#1baf7a]', swatch: 'bg-[#1baf7a]' },
		{ fill: 'fill-[#eda100]', swatch: 'bg-[#eda100]' },
		{ fill: 'fill-[#008300]', swatch: 'bg-[#008300]' },
		{ fill: 'fill-[#4a3aa7]', swatch: 'bg-[#4a3aa7]' }
	];
	const rest = { fill: 'fill-slate-500', swatch: 'bg-slate-500' };
	const pending = { fill: 'fill-slate-300', swatch: 'bg-slate-300' };

	const parts = $derived.by(() => {
		const own = data.rows
			.map((row) => ({ ...row, rank: row.id === null ? -1 : funderIds.indexOf(row.id) }))
			.filter((row) => row.rank >= 0 && row.rank < palette.length)
			.map((row) => ({ name: row.name, cents: row.cents, colour: palette[row.rank]! }));
		const others = data.rows.filter(
			(row) => row.id === null || funderIds.indexOf(row.id) >= palette.length
		);
		const sum = years.map((_, i) => others.reduce((s, r) => s + r.cents[i]!, 0));
		return [
			...own,
			...(others.length ? [{ name: 'Autres et non identifiés', cents: sum, colour: rest }] : []),
			...(data.expected.some(Boolean)
				? [{ name: 'Encore attendu (estimation)', cents: data.expected, colour: pending }]
				: [])
		];
	});
	const lines = $derived([
		...data.rows,
		...(data.expected.some(Boolean)
			? [{ id: -1, name: 'Encore attendu (estimation)', cents: data.expected }]
			: [])
	]);
</script>

<div class="max-w-3xl">
	<YearBars
		title="Subventions encaissées"
		parts={parts.map((p) => p.name)}
		colours={parts.map((p) => p.colour)}
		points={years.map((point, i) => ({ ...point, values: parts.map((p) => p.cents[i]!) }))}
		table={false}
	/>
</div>
<!-- Focusable so that the keyboard can scroll it on a small screen -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class="relative overflow-x-auto"
	role="region"
	aria-label="Subventions par financeur"
	tabindex="0"
>
	<table class="w-full text-sm">
		<caption class="sr-only">Subventions encaissées par financeur et par année</caption>
		<thead>
			<tr class="border-line border-b">
				<th scope="col" class="text-left">Financeur</th>
				{#each years as point (point.year)}
					<th scope="col" class="px-2 text-right">{point.year}{point.forecast ? '*' : ''}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each lines as row (row.id)}
				<tr class="border-line border-b">
					<th scope="row" class="py-1 text-left font-normal">{row.name}</th>
					{#each row.cents as cents, i (i)}
						<td class="px-2 text-right whitespace-nowrap tabular-nums">
							{cents ? formatEuros(cents) : '–'}
						</td>
					{/each}
				</tr>
			{/each}
			<tr class="bg-surface font-semibold">
				<th scope="row" class="py-1 text-left">Total</th>
				{#each data.totals as cents, i (i)}
					<td class="px-2 text-right whitespace-nowrap tabular-nums">{formatEuros(cents)}</td>
				{/each}
			</tr>
			<tr class="text-muted">
				<th scope="row" class="py-1 text-left font-normal">dont investissement</th>
				{#each data.investment as cents, i (i)}
					<td class="px-2 text-right whitespace-nowrap tabular-nums">
						{cents ? formatEuros(cents) : '–'}
					</td>
				{/each}
			</tr>
		</tbody>
	</table>
</div>
