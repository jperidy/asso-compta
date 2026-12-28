<script lang="ts">
	import { formatEffort, daysBetween } from '#lib/domain/actions';
	import { addDays } from '#lib/domain/dates';
	import { shortDay } from '#lib/domain/day-names';
	import type { ActionView } from '#lib/server/services/team-board';
	import { task } from './links';
	import { mark, markColours, markNames } from './marks';
	import Person from './Person.svelte';

	interface Props {
		/** Each action followed by its sub-actions */
		actions: ActionView[];
		today: string;
		eventDate: string;
	}

	let { actions, today, eventDate }: Props = $props();

	const dates = $derived(
		[
			today,
			eventDate,
			...actions.flatMap((action) => [action.dueDate, action.doneDate]).filter(Boolean)
		].sort()
	);
	const from = $derived(addDays(dates[0]!, -2));
	const length = $derived(Math.max(1, daysBetween(from, dates.at(-1)!)));
	const at = (date: string) => Math.min(100, (daysBetween(from, date) / length) * 100);
	/** From the due date to the day it was done, or to today */
	const delay = (action: ActionView) =>
		action.late
			? [action.dueDate, today]
			: action.doneLate
				? [action.dueDate, action.doneDate]
				: null;
	const when = (action: ActionView) =>
		action.status === 'DONE'
			? `Faite le ${shortDay(action.doneDate)}${action.dueDate ? `, prévue le ${shortDay(action.dueDate)}` : ''}`
			: action.dueDate
				? `Pour le ${shortDay(action.dueDate)}`
				: 'Sans date';
</script>

<div>
	<div
		class="hidden sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4"
		aria-hidden="true"
	>
		<span></span>
		<div class="text-muted relative h-6 text-sm">
			<span class="absolute -translate-x-1/2 whitespace-nowrap" style="left: {at(today)}%">
				Aujourd’hui
			</span>
			{#if Math.abs(at(eventDate) - at(today)) > 22}
				<strong class="absolute right-0 whitespace-nowrap">{shortDay(eventDate)}</strong>
			{/if}
		</div>
	</div>
	<ul class="divide-line divide-y">
		{#each actions as action (action.id)}
			{@const late = delay(action)}
			<li
				class={[
					'grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
					action.parent && 'pl-6'
				]}
			>
				<div class="flex items-center gap-3">
					<Person person={action.responsible} bare />
					<div class="min-w-0">
						<a href={task(`/actions/fiche/${action.id}`)} class="font-medium">{action.title}</a>
						<p class="text-muted text-sm">
							{#if action.open && mark(action) !== 'open'}<strong>
									{markNames[mark(action)]}.
								</strong>{/if}
							{when(action)}{action.doneLate ? ', en retard' : ''}{action.required
								? ''
								: ' · facultative'}{action.blockers.length && action.open
								? ` · attend ${action.blockers.map((one) => `« ${one.title} »`).join(', ')}`
								: ''}
						</p>
					</div>
				</div>
				<div class="bg-surface relative h-7 rounded" aria-hidden="true">
					<span
						class="absolute inset-y-0 border-l border-dashed border-slate-500"
						style="left: {at(today)}%"
					></span>
					<span class="border-primary absolute inset-y-0 border-l-2" style="left: {at(eventDate)}%"
					></span>
					{#if late}
						<span
							class="absolute top-1/2 h-1 -translate-y-1/2 bg-red-600"
							style="left: {at(late[0]!)}%; width: {at(late[1]!) - at(late[0]!)}%"
						></span>
					{/if}
					{#if action.open}
						{#each action.slots as slot (slot.date)}
							<span
								class="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 bg-indigo-400"
								style="left: {at(slot.date)}%"
								title="{formatEffort(slot.minutes)} le {shortDay(slot.date)}"
							></span>
						{/each}
					{/if}
					{#if action.dueDate || action.doneDate}
						<span
							class="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white {markColours[
								mark(action)
							]}"
							style="left: {at(action.doneDate || action.dueDate)}%"
						></span>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
	<p class="text-muted mt-2 text-sm">
		Rond : échéance, ou jour où l’action a été faite. Petit carré : travail placé. Trait rouge :
		retard. Pointillés : aujourd’hui. Trait plein : la date visée.
	</p>
</div>
