<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { plural } from '#lib/domain/actions';

	let { data } = $props();
	const back = $derived(`/actions/evenements/${data.id}`);
</script>

<PageHeader
	back={[back, data.name]}
	title="Clore l’événement"
	description="Vos notes seront relues au moment de préparer la prochaine édition."
/>

<Card>
	<Form>
		<Field label="Qu’est-ce qu’on garde ?" name="keepNote" multiline />
		<Field label="Qu’est-ce qu’on change la prochaine fois ?" name="changeNote" multiline />
		{#if data.open}
			<p>
				{plural(data.open, 'action non finie reste', 'actions non finies restent')} à faire dans Pilotage.
			</p>
		{/if}
		<FormEnd submit="Clore l’événement" {back} />
	</Form>
</Card>
