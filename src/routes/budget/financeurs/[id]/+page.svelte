<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const funder = $derived(data.funder);
</script>

<PageHeader
	back={['/budget/financeurs', 'Financeurs']}
	title={funder ? funder.name : 'Ajouter un financeur'}
/>

<Card>
	<Form action="?/save">
		<div class="grid gap-3 sm:grid-cols-2">
			<Field label="Nom" name="name" placeholder="Ex. Mairie" value={funder?.name} required />
			<Field
				label="Mots du libellé"
				name="patterns"
				value={funder?.patterns}
				hint="Séparés par des virgules. Un seul suffit à reconnaître le financeur."
				required
			/>
			<Field
				label="Contact de l’organisme (facultatif)"
				name="contactId"
				options={[['', 'Aucun'], ...data.contacts.map((c): [number, string] => [c.id, c.name])]}
				value={funder?.contactId ?? ''}
				hint="Pour retrouver ses coordonnées et ses conventions sans les ressaisir."
			/>
		</div>
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/budget/financeurs" variant="secondary">Annuler</Button>
		</div>
	</Form>
	{#if funder}
		<Confirm
			label="Supprimer le financeur"
			explanation="Les opérations restent en place, elles ne seront plus attribuées à ce financeur."
			action="?/delete"
		/>
	{/if}
</Card>
