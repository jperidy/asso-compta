<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import InventoryGraph from '#lib/components/InventoryGraph.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	let graph: ReturnType<typeof InventoryGraph> | undefined;

	// Coming back from adding a family, a park or a record: the graph is as it was left
	export const snapshot = {
		capture: () => graph?.capture(),
		restore: (state: Parameters<NonNullable<typeof graph>['restore']>[0]) => graph?.restore(state)
	};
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

<InventoryGraph bind:this={graph} nodes={data.nodes} />
