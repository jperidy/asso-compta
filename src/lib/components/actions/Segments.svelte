<script lang="ts">
	import type { ActionView } from '#lib/server/services/team-board';
	import { mark, markColours, markNames, type Mark } from './marks';

	let { actions }: { actions: ActionView[] } = $props();

	const parts = $derived(
		(Object.keys(markNames) as Mark[])
			.map((name) => ({ name, count: actions.filter((action) => mark(action) === name).length }))
			.filter((part) => part.count)
	);
	const text = $derived(parts.map((part) => `${markNames[part.name]} : ${part.count}`).join(', '));
</script>

{#if parts.length}
	<div class="flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={text}>
		{#each parts as part (part.name)}
			<span class={markColours[part.name]} style="flex: {part.count}"></span>
		{/each}
	</div>
	<p class="text-muted text-sm" aria-hidden="true">{text}</p>
{/if}
