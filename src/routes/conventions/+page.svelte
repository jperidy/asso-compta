<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { agreementKinds, agreementStates } from '#lib/domain/agreements';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(data.user?.role !== 'VIEWER');
	const tones = {
		draft: 'warning',
		upcoming: 'info',
		running: 'good',
		ended: 'neutral',
		cancelled: 'bad'
	} as const;
</script>

<PageHeader
	title="Conventions"
	description="Subventions, partenariats et autres conventions, avec leurs documents et leurs versements."
>
	{#if write}<Button href="/conventions/nouvelle">Ajouter une convention</Button>{/if}
</PageHeader>

<Card>
	<FilterForm>
		<SearchField
			label="Rechercher"
			placeholder="Titre, référence ou organisme"
			value={data.search}
		/>
		<FilterSelect
			label="Type"
			name="type"
			value={data.kind}
			options={[['', 'Tous les types'], ...Object.entries(agreementKinds)]}
		/>
		<FilterSelect
			label="État"
			name="etat"
			value={data.state}
			options={[['', 'Hors résiliées'], ...Object.entries(agreementStates), ['toutes', 'Toutes']]}
		/>
	</FilterForm>
	<p><a href="/conventions/export">Télécharger la liste (CSV)</a></p>
	<DataTable
		caption="Conventions"
		columns={['Convention', 'Organisme', 'Période', 'Montant prévu', 'Reçu ou versé', 'État']}
		rows={data.rows}
		empty="Aucune convention ne correspond."
	>
		{#snippet cells(a)}
			<td>
				<a href="/conventions/{a.id}">{a.title}</a>
				<span class="text-muted block text-sm">
					{agreementKinds[a.kind]}{a.reference ? ` · ${a.reference}` : ''}
				</span>
			</td>
			<td>{a.contact?.name ?? ''}</td>
			<td>
				{#if a.startDate || a.endDate}
					{a.startDate ? formatDate(a.startDate) : '…'} - {a.endDate ? formatDate(a.endDate) : '…'}
				{/if}
			</td>
			<td class="text-right">
				{#if a.amountCents}<Money cents={a.amountCents} />{/if}
			</td>
			<td class="text-right">
				{#if a.settledCents}<Money cents={a.settledCents} />{/if}
			</td>
			<td><Badge tone={tones[a.state]} text={agreementStates[a.state]} /></td>
		{/snippet}
	</DataTable>
</Card>
