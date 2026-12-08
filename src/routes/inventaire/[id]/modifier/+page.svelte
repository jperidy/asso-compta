<script lang="ts">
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
	<Form action="?/save">
		{#key item.id}
			<EquipmentFields {item} families={data.families} />
		{/key}
		<div class="flex flex-wrap gap-2">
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
