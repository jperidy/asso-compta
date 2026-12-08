<script lang="ts">
	import CategoryForm from '#lib/components/CategoryForm.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const category = $derived(data.category);
</script>

<PageHeader
	back={['/reglages/comptes', 'Catégories et comptes']}
	title={category ? `Modifier « ${category.label} »` : 'Nouvelle catégorie'}
	description={category ? 'Les écritures déjà enregistrées ne changent pas.' : undefined}
/>

<Card>
	{#key category?.id}
		<CategoryForm accounts={data.accounts} category={category ?? undefined} />
	{/key}
</Card>
