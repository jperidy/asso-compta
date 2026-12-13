<script lang="ts">
	import { formatEuros } from '#lib/domain/money';
	import type { LandingRow } from '#lib/server/services/landing';

	interface Props {
		caption: string;
		year: number;
		rows: LandingRow[];
		/** Charges are stored negative and read positive */
		sign: 1 | -1;
		/** Sales budget when it is not split between activities */
		sales?: { budgetCents: number | null; byActivity: boolean };
		current: boolean;
		/** Whether the reader may correct what is still to come */
		editable?: boolean;
	}

	let { caption, year, rows, sign, sales, current, editable = false }: Props = $props();

	const sum = (list: LandingRow[], column: (row: LandingRow) => number) =>
		list.reduce((total, row) => total + column(row), 0);
	const subtotal = $derived(sales ? rows.filter((row) => row.role === 'REVENUE') : []);
	const others = $derived(sales ? rows.filter((row) => row.role !== 'REVENUE') : rows);
	const budgeted = $derived(sum(others, (row) => row.budgetCents ?? 0) + (sales?.budgetCents ?? 0));
	const shown = (cents: number) => formatEuros(cents * sign || 0);
</script>

<!-- A positive gap is good news on both sides: amounts are signed, expenses negative -->
{#snippet gap(forecast: number, budget: number | null)}
	{#if budget === null}
		<span class="text-muted">—</span>
	{:else if Math.round((forecast - budget) / 100) === 0}
		0
	{:else}
		<span class={forecast > budget ? 'text-green-800' : 'text-red-800'}>
			{forecast > budget ? '+' : ''}{formatEuros(forecast - budget)}
			<span class="block text-xs">{forecast > budget ? 'mieux' : 'moins bien'}</span>
		</span>
	{/if}
{/snippet}

{#snippet line(
	name: string,
	previous: number,
	budget: number | null,
	actual: number,
	remaining: number,
	forecast: number,
	strong: boolean,
	row?: LandingRow
)}
	<tr class={['border-line border-b', strong && 'bg-surface font-semibold']}>
		<th
			scope="row"
			class={[
				'sticky left-0 min-w-28 px-2 py-2 text-left',
				strong ? 'bg-surface' : 'bg-white font-normal'
			]}
		>
			{name}
			<!-- The column is off screen on a phone until the table is scrolled -->
			<span class="text-muted block text-xs font-normal sm:hidden">
				{current ? 'Atterrissage' : 'Total'} : {shown(forecast)}
			</span>
		</th>
		<td class="text-muted px-2 text-right whitespace-nowrap tabular-nums">{shown(previous)}</td>
		<td class="px-2 text-right whitespace-nowrap tabular-nums">
			{budget === null ? '—' : shown(budget)}
		</td>
		<td class="px-2 text-right whitespace-nowrap tabular-nums">{shown(actual)}</td>
		{#if current}
			<td class="px-2 text-right whitespace-nowrap tabular-nums">
				{#if row && editable}
					<a
						href="/budget/reste?annee={year}&poste={encodeURIComponent(row.key)}"
						class="inline-block min-h-6 underline print:no-underline"
						aria-label="{shown(remaining)}, corriger le reste prévu : {name}"
					>
						{shown(remaining)}
					</a>
				{:else}
					{shown(remaining)}
				{/if}
				{#if row?.corrected}<span class="text-muted block text-xs">corrigé</span>{/if}
			</td>
		{/if}
		<td class="px-2 text-right font-semibold whitespace-nowrap tabular-nums">{shown(forecast)}</td>
		<td class="px-2 text-right whitespace-nowrap tabular-nums">{@render gap(forecast, budget)}</td>
	</tr>
{/snippet}

{#snippet total(name: string, list: LandingRow[], budget: number | null)}
	{@render line(
		name,
		sum(list, (row) => row.previousCents),
		budget,
		sum(list, (row) => row.actualCents),
		sum(list, (row) => row.remainingCents),
		sum(list, (row) => row.forecastCents),
		true
	)}
{/snippet}

<!-- Focusable so that the keyboard can scroll it on a small screen -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="relative overflow-x-auto" role="region" aria-label={caption} tabindex="0">
	<table class="w-full text-sm sm:text-base">
		<caption class="sr-only">{caption}</caption>
		<thead>
			<tr class="border-line border-b">
				<th scope="col" class="sticky left-0 bg-white px-2 text-left">Poste</th>
				<th scope="col" class="px-2 text-right">{year - 1}</th>
				<th scope="col" class="px-2 text-right">Budget</th>
				<th scope="col" class="px-2 text-right">Réalisé</th>
				{#if current}<th scope="col" class="px-2 text-right">Reste prévu</th>{/if}
				<th scope="col" class="px-2 text-right">{current ? 'Atterrissage' : 'Total'}</th>
				<th scope="col" class="px-2 text-right">Écart au budget</th>
			</tr>
		</thead>
		<tbody>
			{#each subtotal as row (row.key)}
				{@render line(
					row.name,
					row.previousCents,
					row.budgetCents,
					row.actualCents,
					row.remainingCents,
					row.forecastCents,
					false,
					row
				)}
			{/each}
			{#if sales}{@render total('Chiffre d’affaires', subtotal, sales.budgetCents)}{/if}
			{#each others as row (row.key)}
				{@render line(
					row.name,
					row.previousCents,
					row.budgetCents,
					row.actualCents,
					row.remainingCents,
					row.forecastCents,
					false,
					row
				)}
			{/each}
			{@render total(`Total ${caption.toLowerCase()}`, rows, budgeted || null)}
		</tbody>
	</table>
</div>
