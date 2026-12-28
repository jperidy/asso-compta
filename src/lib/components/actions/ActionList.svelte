<script lang="ts">
	import type { Snippet } from 'svelte';
	import { capitalize, shortDay } from '#lib/domain/day-names';
	import { formatEffort, waitsFor } from '#lib/domain/actions';
	import { withOrigin } from '#lib/domain/navigation';
	import type { ActionView } from '#lib/server/services/team-board';
	import { here } from '../origin';
	import ActionBadge from './ActionBadge.svelte';
	import Person from './Person.svelte';

	interface Props {
		actions: ActionView[];
		empty?: string;
		/** What else to say about an action, on a line of its own */
		more?: (action: ActionView) => string;
		buttons?: Snippet<[ActionView]>;
	}

	let { actions, empty = 'Aucune action.', more, buttons }: Props = $props();

	const when = (action: ActionView) =>
		action.status === 'DONE'
			? `Faite le ${shortDay(action.doneDate)}`
			: action.dueDate
				? `Pour le ${shortDay(action.dueDate)}`
				: 'Sans date';
</script>

{#if actions.length}
	<ul class="divide-line divide-y">
		{#each actions as action (action.id)}
			{@const extra =
				more?.(action) ||
				(action.open && action.blockers.length
					? waitsFor(action.blockers.map((one) => one.title))
					: '')}
			<li class="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
				<Person person={action.responsible} bare />
				<div class="min-w-0 flex-1 basis-48">
					<a href={withOrigin(`/actions/fiche/${action.id}`, here())} class="font-medium">
						{action.title}
					</a>
					<p class="text-muted text-sm">
						{when(action)} · {formatEffort(action.estimatedMinutes)}{action.event
							? ` · ${action.event.name}`
							: ''}
					</p>
					{#if action.lateText}<p class="text-sm">{capitalize(action.lateText)}</p>{/if}
					{#if extra}<p class="text-sm">{capitalize(extra)}</p>{/if}
				</div>
				<ActionBadge {action} />
				{@render buttons?.(action)}
			</li>
		{/each}
	</ul>
{:else}
	<p class="text-muted">{empty}</p>
{/if}
