<script lang="ts">
	import { formatDuration, formatGap, type Totals } from '#lib/domain/worktime';

	// Four short columns fit a phone: a table is read faster there than a card per line
	let {
		caption,
		heading,
		rows
	}: {
		caption: string;
		heading: string;
		rows: (Totals & { key: string; label: string; href?: string })[];
	} = $props();
</script>

<table class="w-full text-sm sm:text-base">
	<caption class="sr-only">{caption}</caption>
	<thead>
		<tr class="border-line border-b">
			<th scope="col" class="py-1 text-left">{heading}</th>
			<th scope="col" class="px-1 text-right">Prévu</th>
			<th scope="col" class="px-1 text-right">Fait</th>
			<th scope="col" class="text-right">Écart</th>
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.key)}
			<tr class="border-line border-b">
				<th scope="row" class="py-2 text-left font-normal">
					{#if row.href}
						<a href={row.href} class="inline-block min-h-6">{row.label}</a>
					{:else}
						{row.label}
					{/if}
				</th>
				<td class="px-1 text-right tabular-nums">{formatDuration(row.plannedMinutes)}</td>
				<td class="px-1 text-right tabular-nums">{formatDuration(row.doneMinutes)}</td>
				<td class="text-right tabular-nums">{formatGap(row.gapMinutes)}</td>
			</tr>
		{/each}
	</tbody>
</table>
