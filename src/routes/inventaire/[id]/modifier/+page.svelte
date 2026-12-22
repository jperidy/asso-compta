<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import EquipmentFields from '#lib/components/EquipmentFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Modifier la fiche" />

<Card>
	{#if item.assembly}
		<p>
			Dans l’ensemble « {item.assembly.name} » : sa famille et son parc sont ceux de cet ensemble.
		</p>
	{/if}
	<Form action="?/save">
		{#key item.id}
			<EquipmentFields {item} classes={data.classes} object={item.assembly} />
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Supprimer">
	<Confirm
		action="?/delete"
		label="Supprimer la fiche"
		explanation="Pour une fiche créée par erreur. Un matériel vendu ou jeté passe à l’état « Sorti du parc »."
	/>
</Card>
