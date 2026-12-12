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
	title={data.fleet ? 'Modifier la flotte' : 'Nouvelle flotte'}
/>

<Card>
	<Form action="?/save">
		<Field
			label="Nom"
			name="name"
			placeholder="Ex. Flotte de l’école de voile"
			value={data.fleet?.name ?? ''}
			required
			maxlength={190}
		/>
		<Field
			label="Catégorie"
			name="categoryId"
			options={data.categories}
			value={String(data.categoryId)}
			required
		/>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/inventaire/classement" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

{#if data.fleet}
	<Card title="Supprimer">
		<Confirm
			action="?/delete"
			label="Supprimer la flotte"
			explanation="Ses fiches restent dans la catégorie, sans flotte."
		/>
	</Card>
{/if}
