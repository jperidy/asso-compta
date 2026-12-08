<script lang="ts">
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const item = $derived(data.item);
</script>

<PageHeader back={[`/inventaire/${item.id}`, item.name]} title="Rattacher des éléments" />

<Card>
	<Form>
		<EquipmentPicker
			equipment={data.free}
			selected={[]}
			legend="Fiches à rattacher à {item.name}"
			hint="Elles prennent la catégorie et la flotte de cet objet."
		/>
		<div class="flex flex-wrap gap-2">
			<Button>Rattacher</Button>
			<Button href="/inventaire/{item.id}" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
