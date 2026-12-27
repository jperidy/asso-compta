<script lang="ts">
	import PersonForm from '#lib/components/PersonForm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/repertoire', 'Contacts']} title="Ajouter un contact" />
<PersonForm scope={data.scope} categories={data.categories} cancel="/repertoire" />
