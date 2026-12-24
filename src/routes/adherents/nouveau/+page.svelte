<script lang="ts">
	import PersonForm from '#lib/components/PersonForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/adherents', 'Adhérents']} title="Ajouter une personne" />
<Card
	description="Pour une personne qui n’est pas dans OuiRésa. Elle compte comme les autres : mêmes listes, mêmes envois de courriels."
>
	<PersonForm cancel="/adherents" />
</Card>
