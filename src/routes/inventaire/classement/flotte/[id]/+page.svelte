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
	title={data.fleet ? 'Modifier le parc' : 'Nouveau parc'}
/>

<Card>
	<Form action="?/save">
		<Field
			label="Nom"
			name="name"
			placeholder="Ex. Parc de l’école de voile"
			value={data.fleet?.name ?? ''}
			required
			maxlength={190}
		/>
		<Field
			label="Famille"
			name="categoryId"
			options={data.categories}
			value={String(data.categoryId)}
			required
		/>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

{#if data.fleet}
	<Card title="Supprimer">
		<Confirm
			action="?/delete"
			label="Supprimer le parc"
			explanation="Ses fiches restent dans la famille, sans parc."
		/>
	</Card>
{/if}
