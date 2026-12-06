<script lang="ts">
	import { waterfall, type Step } from '#lib/domain/charts';
	import { formatEuros } from '#lib/domain/money';
	import ChartTip from './ui/ChartTip.svelte';

	let { steps, caption }: { steps: Step[]; caption: string } = $props();

	const chart = $derived(waterfall(steps));
</script>

<!-- A table that happens to draw: the bars repeat what the amounts say -->
<ChartTip>
	<table class="w-full table-fixed">
		<caption class="sr-only">{caption}</caption>
		<thead class="sr-only">
			<tr>
				<th scope="col">Étape</th>
				<th scope="col" class="hidden sm:table-cell">Graphique</th>
				<th scope="col">Montant</th>
			</tr>
		</thead>
		<tbody>
			{#each chart.bars as bar, index (index)}
				<tr
					class={['border-line border-b last:border-0', bar.total && 'bg-surface font-semibold']}
					data-tip={`${bar.label}\n${!bar.total && bar.cents > 0 ? '+' : ''}${formatEuros(bar.cents)}`}
				>
					<th scope="row" class={['py-2 pr-2 pl-2 text-left', !bar.total && 'font-normal']}>
						{bar.label}
					</th>
					<td class="hidden w-1/2 sm:table-cell" aria-hidden="true">
						<svg class="block h-6 w-full overflow-visible">
							<rect
								x="{bar.left}%"
								y="2"
								width="{bar.width}%"
								height="20"
								rx="3"
								class={[
									bar.total ? 'fill-primary' : bar.cents > 0 ? 'fill-green-700' : 'fill-red-700',
									'[print-color-adjust:exact]'
								]}
							/>
							<line x1="{chart.zero}%" x2="{chart.zero}%" y1="-6" y2="30" class="stroke-muted" />
						</svg>
					</td>
					<td class="w-32 py-2 pr-2 text-right whitespace-nowrap tabular-nums">
						{!bar.total && bar.cents > 0 ? '+' : ''}{formatEuros(bar.cents)}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</ChartTip>
