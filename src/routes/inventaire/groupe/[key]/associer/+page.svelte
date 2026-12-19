<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={[`/inventaire/groupe/${data.key}`, data.name]} title="Associer du matériel" />

<Card>
	<Form>
		<EquipmentPicker
			equipment={data.free}
			selected={[]}
			legend="Matériel à ranger dans {data.name}"
			hint="Chaque fiche quitte son classement actuel, indiqué entre parenthèses ; ses éléments la suivent."
		/>
		<div class={actions}>
			<Button>Associer</Button>
			<Button href="/inventaire/groupe/{data.key}" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
