<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { formatDuration } from '#lib/domain/worktime';
	import DayCell from './DayCell.svelte';
	import { stateNames, type CellView } from './cells';

	interface Props {
		dates: string[];
		cell: (date: string) => CellView;
		/** What was planned, told only once the day has been entered */
		planned: (date: string) => number;
		onchange: (key: string, value: string) => void;
		today: string;
	}

	let { dates, cell, planned, onchange, today }: Props = $props();

	const name = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' });
</script>

<ul class="grid gap-2 xl:grid-cols-7">
	{#each dates as date (date)}
		{@const day = cell(date)}
		<li
			class={[
				'border-line flex min-w-0 flex-wrap items-center gap-2 rounded-xl border bg-white p-3 xl:flex-col xl:items-stretch',
				date === today && 'outline-ink outline-3'
			]}
		>
			<p class="min-w-0 flex-1 xl:flex-none">
				<strong class="capitalize">{name.format(new Date(date))}</strong>
				{formatDate(date).slice(0, 5)}
				<span class={['block text-sm', day.state === 'todo' ? 'text-amber-900' : 'text-muted']}>
					{day.holiday || stateNames[day.state]}
				</span>
			</p>
			<div class="flex w-48 max-w-full gap-2 xl:w-auto xl:flex-col">
				<DayCell
					cell={day}
					{onchange}
					numeric
					class="h-12 text-lg xl:h-14"
					list="w-28 shrink-0 xl:w-full"
				/>
			</div>
			<p class="text-muted w-full text-xs xl:min-h-8">
				{#if day.state === 'done' && planned(date)}Prévu : {formatDuration(planned(date))}.{/if}
				{day.trace}
			</p>
		</li>
	{/each}
</ul>
