<script lang="ts">
	import ActionFields from '#lib/components/actions/ActionFields.svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
</script>

<PageHeader {back} title="Modifier l’action" description={data.title} />

<Card>
	<Form>
		<ActionFields data={data.form} />
		<FormEnd submit="Enregistrer" back={back[0]} />
	</Form>
</Card>
