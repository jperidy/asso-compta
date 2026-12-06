<script lang="ts">
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';

	interface Props {
		title: string;
		points: { year: number; values: number[]; forecast: boolean; partial: boolean }[];
		/** Names of the stacked parts, when there are several */
		parts?: string[];
		/** One per part: the class filling its bar and the one filling its legend mark */
		colours?: { fill: string; swatch: string }[];
		/** False when the page already gives the exact amounts */
		table?: boolean;
	}

	let {
		title,
		points,
		parts = [],
		colours = [{ fill: 'fill-primary', swatch: 'bg-primary' }],
		table = true
	}: Props = $props();

	const uid = $props.id();
	const total = (values: number[]) => values.reduce((s, v) => s + v, 0);
	const max = $derived(Math.max(1, ...points.map((p) => total(p.values))));
	const thousands = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
	// The top and bottom of the drawing keep room for the labels
	const share = (cents: number) => (Math.max(0, cents) / max) * 80;
	const below = (values: number[], part: number) => total(values.slice(0, part));
	const tip = (point: Props['points'][number]) =>
		[
			`${point.year}${point.forecast ? ' (prévision)' : ''}${point.partial ? ' (incomplète)' : ''}`,
			...(parts.length > 1
				? point.values.flatMap((value, part) =>
						value ? [`${parts[part]} : ${formatEuros(value)}`] : []
					)
				: []),
			`${parts.length > 1 ? 'Total' : title} : ${formatEuros(total(point.values))}`
		].join('\n');
</script>

<figure class="flex min-w-0 flex-col gap-2">
	<figcaption class="font-semibold">
		{title} <span class="text-muted text-sm">(k€)</span>
	</figcaption>
	{#if parts.length > 1}
		<ul class="flex flex-wrap gap-3 text-sm">
			{#each parts as part, index (part)}
				<li class="flex items-center gap-1.5">
					<span class={['size-3 rounded-sm [print-color-adjust:exact]', colours[index]?.swatch]}
					></span>
					{part}
				</li>
			{/each}
		</ul>
	{/if}
	<ChartTip>
		<svg class="h-52 w-full [print-color-adjust:exact]" aria-hidden="true">
			<defs>
				<pattern id="{uid}-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
					<path d="M-1 1l2-2M0 6l6-6M5 7l2-2" class="stroke-white" stroke-width="2" />
				</pattern>
			</defs>
			{#each points as point, index (point.year)}
				{@const x = (index + 0.15) * (100 / points.length)}
				{@const width = 70 / points.length}
				{@const centre = (index + 0.5) * (100 / points.length)}
				{#each point.values as value, part (part)}
					<rect
						x="{x}%"
						y="{88 - share(below(point.values, part)) - share(value)}%"
						width="{width}%"
						height="{share(value)}%"
						class={[colours[part]?.fill, point.partial && 'opacity-50']}
					/>
				{/each}
				{#if point.forecast}
					<rect
						x="{x}%"
						y="{88 - share(total(point.values))}%"
						width="{width}%"
						height="{share(total(point.values))}%"
						fill="url(#{uid}-hatch)"
					/>
				{/if}
				<text
					x="{centre}%"
					y="{85 - share(total(point.values))}%"
					text-anchor="middle"
					class="fill-ink text-xs font-semibold"
				>
					{thousands.format(total(point.values) / 100_000)}
				</text>
				<text x="{centre}%" y="97%" text-anchor="middle" class="fill-muted text-xs">
					{point.year}{point.forecast ? '*' : ''}{point.partial ? '°' : ''}
				</text>
				<rect
					x="{index * (100 / points.length)}%"
					y="0"
					width="{100 / points.length}%"
					height="100%"
					class="fill-transparent"
					data-tip={tip(point)}
				/>
			{/each}
			<line x1="0" x2="100%" y1="88%" y2="88%" class="stroke-muted" />
		</svg>
	</ChartTip>
	{#if points.some((p) => p.forecast)}<p class="text-muted text-xs">* prévision (hachurée)</p>{/if}
	{#if points.some((p) => p.partial)}
		<p class="text-muted text-xs">° année incomplète, à ne pas comparer</p>
	{/if}
	{#if table}
		<details class="print:hidden">
			<summary class="cursor-pointer text-sm font-medium">Montants exacts</summary>
			<table class="mt-2 w-full text-sm">
				<caption class="sr-only">{title}, par année</caption>
				<thead>
					<tr>
						<th scope="col" class="text-left">Année</th>
						{#each parts as part (part)}<th scope="col" class="text-right">{part}</th>{/each}
						<th scope="col" class="text-right">Total</th>
					</tr>
				</thead>
				<tbody>
					{#each points as point (point.year)}
						<tr>
							<th scope="row" class="text-left font-normal">
								{point.year}{point.forecast ? ' (prévision)' : ''}{point.partial
									? ' (incomplète)'
									: ''}
							</th>
							{#if parts.length}
								{#each point.values as value, part (part)}
									<td class="text-right tabular-nums">{formatEuros(value)}</td>
								{/each}
							{/if}
							<td class="text-right tabular-nums">{formatEuros(total(point.values))}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</details>
	{/if}
</figure>
