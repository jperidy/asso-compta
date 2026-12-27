<script lang="ts">
	import PersonForm from '#lib/components/PersonForm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(`/adherents/${data.person.id}`);
</script>

<PageHeader
	back={[back, data.name]}
	title="Modifier la fiche"
	description="Ce que vous corrigez ici n’est plus écrasé par un nouvel import."
/>
<PersonForm person={data.person} scope={data.scope} categories={data.categories} cancel={back} />
