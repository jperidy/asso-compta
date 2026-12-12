<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/budget/versions', 'Versions']} title="Valider le budget" />

<Card
	title="Figer le budget"
	description="Les montants prévus de l’année et les hypothèses sont conservés tels qu’ils sont aujourd’hui."
>
	<Form>
		<div class="grid gap-4 sm:grid-cols-2">
			<Field label="Année du budget" name="year" type="number" value={data.year} required />
			<Field
				label="Nom de la version"
				name="name"
				placeholder="Ex. Budget initial, Révision de septembre"
				required
			/>
			<Field
				label="Date de validation"
				name="validatedOn"
				type="date"
				value={data.today}
				required
			/>
			<Field
				label="Validé par"
				name="body"
				placeholder="Ex. conseil d’administration"
				hint="Instance qui a approuvé le budget, en texte libre"
			/>
		</div>
		<div class={actions}>
			<Button>Valider le budget</Button>
			<Button href="/budget/versions" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
