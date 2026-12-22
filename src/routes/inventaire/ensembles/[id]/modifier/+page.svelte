<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const assembly = $derived(data.assembly);
	const back = $derived(origin() ?? `/inventaire/ensembles/${assembly.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : assembly.name]}
	title="Modifier l’ensemble"
/>

<Card>
	<Form action="?/save">
		{#key assembly.id}
			<Field label="Nom" name="name" value={assembly.name} required maxlength={450} />
			<Field
				label="Où est rangé cet ensemble"
				name="place"
				options={data.places}
				value={data.place}
				hint="Ses équipements, et ses sous-ensembles, suivent."
			/>
			<Field label="Observations" name="notes" value={assembly.notes} multiline maxlength={2000} />
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Dégrouper">
	<Confirm
		action="?/dissolve"
		label="Dégrouper l’ensemble"
		explanation="L’ensemble disparaît ; ses équipements restent où ils sont, avec leur fiche, leur journal et leurs valeurs."
	/>
</Card>
