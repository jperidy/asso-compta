<script lang="ts">
	import FormEnd from '#lib/components/actions/FormEnd.svelte';
	import { backLink } from '#lib/components/actions/links';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(backLink(['/actions/planning', 'Agenda et temps']));
	let from = $derived(data.today);
</script>

<PageHeader
	{back}
	title="Réserver du temps"
	description="Facultatif, pour des cours ou de l’encadrement. Ce temps n’est plus proposé pour les actions ; les heures prévues ne changent pas."
/>

<Card>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Pour quoi" name="label" required maxlength={100} value="Cours" />
			<Field
				label="Personne"
				name="memberId"
				required
				options={[['', 'Choisir une personne'], ...data.people]}
				value={data.person ?? ''}
			/>
			<Field label="Du" name="from" type="date" required min={data.today} bind:value={from} />
			<Field label="Au" name="to" type="date" required min={from} value={from} />
			<Field
				label="Durée par jour"
				name="minutes"
				required
				value="3 h"
				hint="Posée seulement les jours où des heures sont prévues, 60 jours au plus."
			/>
		</div>
		<FormEnd submit="Réserver" back={back[0]} />
	</Form>
</Card>
