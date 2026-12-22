<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import { origin } from '#lib/components/origin';
	import { originLabel } from '#lib/domain/navigation';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const assembly = $derived(data.assembly);
	const back = $derived(origin() ?? `/inventaire/ensembles/${assembly.id}`);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : assembly.name]}
	title="Ajouter des équipements"
/>

<Card>
	<Form>
		<EquipmentPicker
			equipment={data.free}
			selected={[]}
			legend="Équipements à mettre dans {assembly.name}"
			hint="Ils prennent la famille et le parc de l’ensemble. Seuls ceux qui ne sont pas déjà dans un ensemble sont proposés."
		/>
		<div class={actions}>
			<Button>Ajouter</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
