<script lang="ts">
	import { hundred, hundredParts, type YearRoles } from '#lib/domain/charts';
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';

	let { points }: { points: YearRoles[] } = $props();

	// Palette checked for colour blindness, in this order; the grey stands for what is not sorted
	const colours = [
		{ fill: 'fill-[#2a78d6]', swatch: 'bg-[#2a78d6]' },
		{ fill: 'fill-[#1baf7a]', swatch: 'bg-[#1baf7a]' },
		{ fill: 'fill-[#eda100]', swatch: 'bg-[#eda100]' },
		{ fill: 'fill-slate-400', swatch: 'bg-slate-400' },
		{ fill: 'fill-[#4a3aa7]', swatch: 'bg-[#4a3aa7]' }
	];

	const years = $derived(points.flatMap((point) => hundred(point) ?? []));
	const spent = (values: number[]) => values.slice(0, 4).reduce((sum, cents) => sum + cents, 0);
	const scale = $derived(Math.max(10_000, ...years.map((year) => spent(year.values))));
	const name = (year: (typeof years)[number]) => year.label ?? String(year.year);
	const long = $derived(years.some((year) => year.label));
	// A part nobody has is not worth a legend entry
	const parts = $derived(
		hundredParts
			.map((part, index) => ({ part, index }))
			.filter(({ index }) => index === 4 || years.some((year) => year.values[index]))
	);
	const label = (year: (typeof years)[number]) =>
		`${name(year)}${year.forecast ? ' (prévision)' : ''}${year.partial ? ' (incomplète)' : ''}`;
	const tip = (year: (typeof years)[number]) =>
		[
			`${label(year)} : sur 100 € gagnés`,
			...year.values.flatMap((cents, part) =>
				cents ? [`${hundredParts[part]} : ${formatEuros(cents)}`] : []
			)
		].join('\n');
</script>

{#if years.length}
	<figure class="flex min-w-0 flex-col gap-3">
		<figcaption class="sr-only">Répartition de 100 € gagnés, année par année</figcaption>
		<ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
			{#each parts as { part, index } (part)}
				<li class="flex items-center gap-1.5">
					<span class={['size-3 rounded-sm [print-color-adjust:exact]', colours[index]!.swatch]}
					></span>
					{part}
				</li>
			{/each}
		</ul>
		<ChartTip class="flex flex-col gap-1">
			{#each years as year (name(year))}
				<div
					class={[
						'grid items-center gap-2',
						long ? 'grid-cols-[7.5rem_1fr]' : 'grid-cols-[3.5rem_1fr]'
					]}
					data-tip={tip(year)}
				>
					<span class="text-muted text-xs">
						{name(year)}{year.forecast ? '*' : ''}{year.partial ? '°' : ''}
					</span>
					<svg class="h-8 w-full [print-color-adjust:exact]" aria-hidden="true">
						{#each year.values as cents, part (part)}
							{#if cents > 0}
								<rect
									x="{(year.values.slice(0, part).reduce((sum, value) => sum + value, 0) / scale) *
										100}%"
									y="3"
									width="{(cents / scale) * 100}%"
									height="26"
									class={colours[part]!.fill}
								/>
							{/if}
						{/each}
						<line
							x1="{(10_000 / scale) * 100}%"
							x2="{(10_000 / scale) * 100}%"
							y1="0"
							y2="32"
							class="stroke-ink"
							stroke-dasharray="3 3"
						/>
					</svg>
				</div>
			{/each}
		</ChartTip>
		{#if years.some((year) => spent(year.values) > 10_000)}
			<p class="text-muted text-xs">
				Quand les dépenses dépassent 100 €, la barre déborde : l’année est en déficit.
			</p>
		{/if}
		{#if years.some((year) => year.forecast)}<p class="text-muted text-xs">* prévision</p>{/if}
		{#if years.some((year) => year.partial)}
			<p class="text-muted text-xs">° année incomplète, à ne pas comparer</p>
		{/if}
		<!-- Focusable so that the keyboard can scroll it on a small screen -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="relative overflow-x-auto" role="region" aria-label="Pour 100 € gagnés" tabindex="0">
			<table class="w-full text-sm">
				<caption class="sr-only">Où vont 100 € gagnés, par année</caption>
				<thead>
					<tr class="border-line border-b">
						<th scope="col" class="text-left">Année</th>
						{#each parts as { part } (part)}
							<th scope="col" class="px-2 text-right">{part}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each years as year (name(year))}
						<tr class="border-line border-b">
							<th scope="row" class="py-1 text-left font-normal whitespace-nowrap">
								{label(year)}
							</th>
							{#each parts as { index } (index)}
								{@const cents = year.values[index]!}
								<td class="px-2 text-right whitespace-nowrap tabular-nums">
									{index === 4 && cents < 0 ? 'Déficit ' : ''}{formatEuros(cents)}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</figure>
{/if}
