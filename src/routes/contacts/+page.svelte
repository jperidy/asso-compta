<script lang="ts">
	import { fullControl } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { normalize } from '#lib/domain/assistant';
	import { contactKinds } from '#lib/domain/labels';

	let { data } = $props();
	let query = $state('');
	const contacts = $derived(
		data.contacts.filter((c) => normalize(c.name).includes(normalize(query)))
	);
</script>

<PageHeader title="Contacts">
	<Button href="/contacts/nouveau">Ajouter un contact</Button>
</PageHeader>
<Card>
	<label class="flex flex-col gap-1">
		<span class="font-medium">Rechercher un nom</span>
		<input class={fullControl} type="search" bind:value={query} />
	</label>
	<DataTable caption="Contacts" columns={['Nom', 'Type', 'Coordonnées']} rows={contacts}>
		{#snippet cells(c)}
			<td><a href="/contacts/{c.id}">{c.name}</a></td>
			<td>{contactKinds[c.kind]}</td>
			<td>{[c.phone, c.email, c.city].filter(Boolean).join(' · ')}</td>
		{/snippet}
	</DataTable>
</Card>
