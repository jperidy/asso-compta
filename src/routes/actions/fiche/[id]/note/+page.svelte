<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(backLink([`/actions/fiche/${data.id}`, data.title]));
</script>

<PageHeader {back} title="Ajouter une note" description={data.title} />

<Card>
	<Form>
		<Field label="Note" name="text" multiline rows={5} required />
		<FormEnd submit="Ajouter la note" back={back[0]} />
	</Form>
</Card>
