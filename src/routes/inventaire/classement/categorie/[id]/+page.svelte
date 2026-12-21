<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { origin } from '#lib/components/origin';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import { originLabel } from '#lib/domain/navigation';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const back = $derived(origin() ?? '/inventaire/classement');
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Familles et parcs']}
	title={data.category ? 'Renommer la famille' : 'Nouvelle famille'}
/>

<Card>
	<Form action="?/save">
		<Field
			label="Nom"
			name="name"
			placeholder="Ex. Voiliers"
			value={data.category?.name ?? ''}
			required
			maxlength={190}
		/>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

{#if data.category}
	<Card title="Supprimer">
		<Confirm
			action="?/delete"
			label="Supprimer la famille"
			explanation="Possible quand elle n’a plus ni fiche ni parc."
		/>
	</Card>
{/if}
