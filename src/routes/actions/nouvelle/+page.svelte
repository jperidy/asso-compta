<script lang="ts">
	import ActionFields from '#lib/components/actions/ActionFields.svelte';
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(backLink(['/actions/pilotage', 'Pilotage']));
</script>

<PageHeader {back} title={data.form.parent ? 'Nouvelle sous-action' : 'Nouvelle action'} />

<Card>
	<Form>
		<ActionFields data={data.form} />
		<FormEnd submit="Créer l’action" back={back[0]} />
	</Form>
</Card>
