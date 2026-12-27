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

<PageHeader {back} title="Mettre en attente" description={data.title} />

<Card>
	<Form>
		<Field
			label="Qu’est-ce qu’on attend ?"
			name="reason"
			required
			maxlength={300}
			value={data.reason}
			placeholder="Ex. pièce commandée, réponse de la mairie"
		/>
		<Field
			label="Relancer le"
			name="remindDate"
			type="date"
			required
			min={data.today}
			value={data.inAWeek}
			hint="L’action revient dans « À faire maintenant » ce jour-là."
		/>
		<FormEnd submit="Mettre en attente" back={back[0]} />
	</Form>
</Card>
