<script lang="ts">
	import { salesStatuses } from '#lib/domain/labels';
	import Badge from './ui/Badge.svelte';

	let { status }: { status: keyof typeof salesStatuses } = $props();

	const tones = {
		DRAFT: 'neutral',
		ISSUED: 'warning',
		ACCEPTED: 'good',
		REFUSED: 'bad',
		INVOICED: 'good',
		PAID: 'good',
		CANCELLED: 'neutral'
	} as const;
</script>

<Badge tone={tones[status]} text={salesStatuses[status]} />
