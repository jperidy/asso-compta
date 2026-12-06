<script lang="ts">
	import { fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { contactKinds } from '#lib/domain/labels';

	let { data } = $props();
</script>

<PageHeader title="Contacts">
	<Button href="/contacts/nouveau">Ajouter un contact</Button>
</PageHeader>
<Card>
	<FilterForm>
		<SearchField label="Rechercher" placeholder="Nom, ville, e-mail…" value={data.search} />
		<label class="flex flex-col gap-1">
			<span class="font-medium">Type</span>
			<select name="type" class={fullControl}>
				<option value="">Tous</option>
				<option value="CLIENT" selected={data.kind === 'CLIENT'}>Clients</option>
				<option value="SUPPLIER" selected={data.kind === 'SUPPLIER'}>Fournisseurs</option>
			</select>
		</label>
	</FilterForm>
	<DataTable
		caption="Contacts"
		columns={['Nom', 'Type', 'Coordonnées']}
		rows={data.contacts}
		empty="Aucun contact ne correspond."
	>
		{#snippet cells(c)}
			<td><a href="/contacts/{c.id}">{c.name}</a></td>
			<td>{contactKinds[c.kind]}</td>
			<td>{[c.phone, c.email, c.city].filter(Boolean).join(' · ')}</td>
		{/snippet}
	</DataTable>
</Card>
