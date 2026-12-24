<script lang="ts">
	import PersonForm from '#lib/components/PersonForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={[`/adherents/${data.person.id}`, 'Fiche']} title="Modifier la fiche" />
<Card description="Ce que vous corrigez ici n’est plus écrasé par un nouvel import.">
	<PersonForm person={data.person} cancel="/adherents/{data.person.id}" />
</Card>
