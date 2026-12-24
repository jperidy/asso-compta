<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import EquipmentPicker from '#lib/components/EquipmentPicker.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const row = $derived(data.allocation);
	const back = $derived(carry(`/inventaire/affectations/${row.id}/repartition`));
</script>

<PageHeader
	back={[back, 'Ajuster la répartition']}
	title="Ajouter du matériel"
	description="{row.category} - {row.purchase?.label ?? row.transaction?.label}"
/>

<Card>
	<Form>
		<EquipmentPicker
			equipment={data.free}
			selected={[]}
			groups={data.groups}
			legend="Matériels à ajouter à ce rattachement"
			hint="Le montant est de nouveau réparti à parts égales entre tous les matériels, ceux d’aujourd’hui et ceux que vous cochez ; vous ajustez ensuite chaque part."
		/>
		<div class={actions}>
			<Button>Ajouter</Button>
			<Button href={back} variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
