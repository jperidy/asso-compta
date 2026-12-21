<script lang="ts">
	import InventoryGraph from '#lib/components/InventoryGraph.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/inventaire/graphe', 'Graphe']}
	title="Réorganiser l’inventaire"
	description="Déplacez un parc, un ensemble ou un équipement, puis appliquez tout d’un coup."
/>

<InventoryGraph nodes={data.nodes} editable />
