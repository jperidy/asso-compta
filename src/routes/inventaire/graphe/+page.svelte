<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import InventoryGraph from '#lib/components/InventoryGraph.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Inventaire en graphe"
	description="L’établissement, ses familles, leurs parcs, puis les ensembles et les équipements."
>
	{#if access.write}
		<Button href="/inventaire/graphe/reorganiser">Réorganiser</Button>
	{/if}
</PageHeader>

<InventoryGraph nodes={data.nodes} />
