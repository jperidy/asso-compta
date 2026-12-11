<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Versions validées"
	description="Un budget validé est figé sous un nom. Pour le modifier en cours d’année, on valide une nouvelle version : les précédentes restent consultables."
>
	{#if write}<Button href="/budget/versions/valider">Valider le budget</Button>{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Versions du budget"
		columns={['Année', 'Version', 'Validée le', 'Par']}
		rows={data.versions}
		empty="Aucune version validée."
	>
		{#snippet cells(version)}
			<td>{version.year}</td>
			<td class="font-medium"><a href="/budget/versions/{version.id}">{version.name}</a></td>
			<td>{formatDate(version.validatedOn)}</td>
			<td>{version.body}</td>
		{/snippet}
	</DataTable>
</Card>
