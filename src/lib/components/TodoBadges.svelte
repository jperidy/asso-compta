<script lang="ts">
	import Badge from './ui/Badge.svelte';

	let { late, soon }: { late: number; soon: number } = $props();

	// A single block: a space between two would keep the table cell from counting as empty
	const badges = $derived(
		[
			{ tone: 'bad' as const, count: late, text: 'en retard' },
			{ tone: 'warning' as const, count: soon, text: 'à venir' }
		].filter((badge) => badge.count)
	);
</script>

{#each badges as badge (badge.text)}<Badge
		tone={badge.tone}
		text="{badge.count} {badge.text}"
	/>{/each}
