<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { canWrite } from '#lib/domain/permissions';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/operations', 'Autres recettes']}
	title="Cotisations des adhérents"
	description="Qui a payé, pour quelle période. Chaque cotisation est une recette sur le compte 756."
>
	{#if write}<Button href="/operations/cotisations/nouvelle">
			Enregistrer une cotisation
		</Button>{/if}
</PageHeader>

<Card title="Cotisations {data.year}">
	<FilterForm>
		<Field label="Année" name="annee" type="number" value={String(data.year)} />
	</FilterForm>
	<DataTable
		caption="Cotisations de l’année"
		columns={['Adhérent', 'Période', 'Montant']}
		rows={data.memberships}
		empty="Aucune cotisation cette année."
	>
		{#snippet cells(row)}
			<td><a href="/contacts/{row.contactId}">{row.contact.name}</a></td>
			<td>{formatDate(row.periodStart)} au {formatDate(row.periodEnd)}</td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Adhérents à jour aujourd’hui ({data.members.length})">
	{#if data.members.length}
		<ul class="flex flex-wrap gap-x-6 gap-y-1">
			{#each data.members as member (member.id)}<li>{member.name}</li>{/each}
		</ul>
	{:else}
		<p>Aucun adhérent à jour.</p>
	{/if}
</Card>
