<script lang="ts">
	import OperationList from '#lib/components/OperationList.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { canWrite } from '#lib/domain/permissions';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Planning de maintenance"
	description="Les opérations prévues et les échéances des fiches."
>
	{#if write}<Button href="/inventaire/maintenances/nouvelle">
			Planifier une maintenance
		</Button>{/if}
</PageHeader>

{#each data.sections as section (section.title)}
	<Card title={section.title}>
		<OperationList operations={section.operations} today={data.today} />
	</Card>
{:else}
	<Card><p>Rien de prévu pour le moment.</p></Card>
{/each}
