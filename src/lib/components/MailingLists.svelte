<script lang="ts">
	import Card from './ui/Card.svelte';

	let { lists }: { lists: { id: number; name: string }[] } = $props();
</script>

{#if lists.length}
	<Card title="Listes de diffusion">
		<ul class="flex flex-wrap gap-x-5 gap-y-2">
			{#each lists as list (list.id)}
				<li><a href="/communication/listes/{list.id}">{list.name}</a></li>
			{/each}
		</ul>
	</Card>
{/if}
