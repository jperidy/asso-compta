<script lang="ts">
	import { actionStatuses, type ActionStatus } from '#lib/domain/actions';
	import Badge from '../ui/Badge.svelte';

	let { action }: { action: { status: ActionStatus; late: boolean; doneLate: boolean } } = $props();

	const tones = {
		TODO: 'neutral',
		DOING: 'info',
		WAIT: 'warning',
		DONE: 'good',
		CANCELLED: 'neutral'
	} as const;
</script>

{#if action.late}
	<Badge tone="bad" text={action.status === 'WAIT' ? 'En attente, en retard' : 'En retard'} />
{:else}
	<Badge
		tone={tones[action.status]}
		text={action.doneLate ? 'Faite en retard' : actionStatuses[action.status]}
	/>
{/if}
