<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/inventaire/classement', 'Catégories et flottes']}
	title={data.category ? 'Renommer la catégorie' : 'Nouvelle catégorie'}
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
			<Button href="/inventaire/classement" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

{#if data.category}
	<Card title="Supprimer">
		<Confirm
			action="?/delete"
			label="Supprimer la catégorie"
			explanation="Possible quand elle n’a plus ni fiche ni flotte."
		/>
	</Card>
{/if}
