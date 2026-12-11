<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader title="Autres recettes">
	<Button href="/operations/cotisations" variant="secondary">Cotisations</Button>
	<Button href="/operations/recus" variant="secondary">Dons et reçus</Button>
	{#if write}
		<Button href="/operations/recette">Enregistrer une recette</Button>
		<Button href="/operations/mouvement" variant="secondary">Versement ou retrait de caisse</Button>
	{/if}
</PageHeader>

<Card title="Dernières opérations">
	<FilterForm>
		<SearchField
			label="Rechercher"
			placeholder="Mot du libellé, ex. cotisation"
			value={data.search}
		/>
	</FilterForm>
	<DataTable
		caption="Recettes et mouvements"
		columns={['Date', 'Libellé', 'Montant', 'Action']}
		rows={data.operations}
		empty="Aucune opération ne correspond."
	>
		{#snippet cells(entry)}
			<td>{formatDate(entry.date)}</td>
			<td>{entry.label}</td>
			<td class="text-right">
				<Money cents={entry.lines.reduce((sum, line) => sum + line.debitCents, 0)} />
			</td>
			<td>
				{#if entry.reversedBy}
					Annulée
				{:else if write}
					<a href="/operations/{entry.sourceId}">
						Annuler<span class="sr-only"> : {entry.label}</span>
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
