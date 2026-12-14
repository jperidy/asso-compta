<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { formatDuration, monthWeeks } from '#lib/domain/worktime';
	import DayCell from './DayCell.svelte';
	import type { CellView } from './cells';
	import type { MonthSummary } from './summary';

	interface Props {
		year: number;
		cell: (date: string) => CellView;
		summary: (dates: string[]) => MonthSummary;
		onchange: (key: string, value: string) => void;
		monthHref: (month: string) => string;
		today: string;
	}

	let { year, cell, summary, onchange, monthHref, today }: Props = $props();

	const name = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });
	const months = $derived(
		Array.from({ length: 12 }, (_, index) => {
			const key = `${year}-${String(index + 1).padStart(2, '0')}`;
			const weeks = monthWeeks(key);
			const dates = weeks.flat().filter((date) => date !== null);
			return { key, weeks, dates, title: name.format(new Date(`${key}-01`)) };
		})
	);
	// On a phone one month is open: the current one, or January of another year
	const opened = $derived(today.startsWith(`${year}-`) ? today.slice(0, 7) : `${year}-01`);
</script>

<div class="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
	{#each months as month (month.key)}
		{@const totals = summary(month.dates)}
		<section
			class="border-line shadow-card flex min-w-0 flex-col gap-2 rounded-2xl border bg-white p-3"
		>
			<h2 class="text-base font-bold capitalize">
				<a href={monthHref(month.key)}>{month.title}</a>
			</h2>
			<input
				type="checkbox"
				id="month-{month.key}"
				class="peer sr-only sm:hidden"
				checked={month.key === opened}
			/>
			<label
				for="month-{month.key}"
				class="peer-focus-visible:outline-primary border-line flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium peer-focus-visible:outline-2 sm:hidden"
			>
				Afficher ou replier les jours<span class="sr-only"> de {month.title}</span>
			</label>
			<div class="hidden grid-cols-7 gap-1 peer-checked:grid sm:grid">
				{#each ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as letter, index (index)}
					<span class="text-muted text-center text-xs" aria-hidden="true">{letter}</span>
				{/each}
				{#each month.weeks as week, row (row)}
					{#each week as date, column (column)}
						{#if date}
							<div class={['min-w-0 rounded-md', date === today && 'outline-ink outline-3']}>
								<span class="text-muted block text-center text-xs" aria-hidden="true">
									{Number(formatDate(date).slice(0, 2))}
								</span>
								<DayCell cell={cell(date)} {onchange} class="h-11 text-xs sm:h-8" />
							</div>
						{:else}
							<span></span>
						{/if}
					{/each}
				{/each}
			</div>
			<p class="text-muted text-sm">
				Fait {formatDuration(totals.done)}
				{#if totals.missing}
					· <strong class="text-amber-900">{totals.missing} j à saisir</strong>
				{/if}
				· prévu {formatDuration(totals.planned)}
			</p>
		</section>
	{/each}
</div>
