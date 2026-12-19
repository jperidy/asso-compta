<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { formatDuration, monthWeeks, weekNumber, weekStart } from '#lib/domain/worktime';
	import DayCell from './DayCell.svelte';
	import { cellStyle, stateNames, type CellView } from './cells';
	import type { MonthSummary } from './summary';

	interface Props {
		month: string;
		cell: (date: string) => CellView;
		summary: (dates: string[]) => MonthSummary;
		onchange: (key: string, value: string) => void;
		today: string;
	}

	let { month, cell, summary, onchange, today }: Props = $props();

	const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
	const columns = 'md:grid-cols-[repeat(7,minmax(0,1fr))_7rem]';
	const weeks = $derived(
		monthWeeks(month).map((week) => {
			const dates = week.filter((date) => date !== null);
			return { week, dates, start: weekStart(dates[0]!) };
		})
	);
</script>

<!-- On a phone, a small calendar leads to the line of a day -->
<p class="text-muted text-sm md:hidden">
	Heures de chaque jour (le petit chiffre est le jour du mois). Touchez un jour pour le saisir.
</p>
<nav
	aria-label="Jours du mois"
	class="border-line grid grid-cols-7 gap-1 rounded-2xl border bg-white p-2 md:hidden"
>
	{#each days as day (day)}
		<span class="text-muted text-center text-xs font-semibold" aria-hidden="true">{day}</span>
	{/each}
	{#each weeks as row (row.start)}
		{#each row.week as date, column (column)}
			{#if date}
				<a
					href="#day-{date}"
					class="relative flex h-12 items-center justify-center rounded-md border text-sm font-bold {cellStyle(
						cell(date)
					)} {date === today ? 'outline-ink outline-3' : ''}"
				>
					<span
						class="absolute top-0.5 left-1 text-[0.65rem] leading-none font-normal opacity-80"
						aria-hidden="true"
					>
						{Number(formatDate(date).slice(0, 2))}
					</span>
					<span aria-hidden="true">{cell(date).value}</span>
					<span class="sr-only">
						{formatDate(date)}, {stateNames[cell(date).state]}{cell(date).value
							? `, ${cell(date).value}`
							: ''}
					</span>
				</a>
			{:else}
				<span></span>
			{/if}
		{/each}
	{/each}
</nav>

<div class="flex flex-col gap-1.5">
	<div class="text-muted hidden gap-1.5 text-sm font-semibold md:grid {columns}" aria-hidden="true">
		{#each days as day (day)}<span class="px-2">{day}</span>{/each}
		<span class="px-2">Semaine</span>
	</div>
	{#each weeks as row (row.start)}
		{@const totals = summary(row.dates)}
		<div class="flex flex-col gap-1.5 md:grid {columns}">
			<p
				class="order-first flex justify-between gap-2 pt-3 text-sm md:order-last md:flex-col md:justify-center md:gap-0 md:rounded-lg md:bg-primary-soft md:p-2"
			>
				<strong>Semaine {weekNumber(row.start)}</strong>
				<span>Fait {formatDuration(totals.done)}</span>
				{#if totals.missing}
					<strong class="text-amber-900">{totals.missing} j à saisir</strong>
				{/if}
				<span>Prévu {formatDuration(totals.planned)}</span>
			</p>
			{#each row.week as date, index (index)}
				{#if date}
					<div
						id="day-{date}"
						class={[
							'border-line flex min-w-0 scroll-mt-20 items-center gap-2 rounded-lg border bg-white p-2 md:flex-col md:items-stretch md:gap-1',
							date === today && 'outline-ink outline-3'
						]}
					>
						<p class="flex-1 text-sm md:flex-none">
							<span class="font-semibold md:sr-only">{days[index]}</span>
							{formatDate(date).slice(0, 2)}
							<span class="text-muted block text-xs md:hidden">
								{cell(date).holiday || stateNames[cell(date).state]}
							</span>
						</p>
						<div class="flex w-48 gap-2 md:w-auto">
							<DayCell
								cell={cell(date)}
								{onchange}
								numeric
								class="h-11 text-base"
								list="w-28 shrink-0 md:hidden"
							/>
						</div>
					</div>
				{:else}
					<span class="hidden md:block"></span>
				{/if}
			{/each}
		</div>
	{/each}
</div>
