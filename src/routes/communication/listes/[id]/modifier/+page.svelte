<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(`/communication/listes/${data.list.id}`);
</script>

<PageHeader back={[back, data.list.name]} title="Renommer ou supprimer la liste" />
<Card title="Renommer">
	<Form action="?/rename">
		<Field label="Nom de la liste" name="name" value={data.list.name} required />
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button variant="secondary" href={back}>Annuler</Button>
		</div>
	</Form>
</Card>
<Card title="Supprimer">
	<p>
		Les contacts restent dans l’application et les messages déjà envoyés ne changent pas. Une
		audience qui utilise cette liste ne désignera plus ses membres.
	</p>
	<Confirm label="Supprimer la liste" explanation="Action définitive." action="?/delete" />
</Card>
