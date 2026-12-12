<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import PurchaseForm from '#lib/components/PurchaseForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
	const purchase = $derived(data.purchase);
	const base = $derived(carry(`/depenses/${purchase.id}`));
</script>

<PageHeader
	back={[base, `Dépense ${purchase.number}`]}
	title="Modifier la dépense {purchase.number}"
/>

<Card>
	<Form action="?/update">
		{#key purchase.id}
			<PurchaseForm
				contacts={data.contacts}
				categories={data.categories}
				axis={data.axis}
				split={purchase.lines.length > 1}
				purchase={{ ...purchase, axisValueId: purchase.lines[0]?.axisValueId }}
			/>
		{/key}
		<div class={actions}>
			<Button>Enregistrer les modifications</Button>
			<Button href={base} variant="secondary">Annuler</Button>
		</div>
	</Form>
	<Confirm
		action="?/cancel"
		label="Annuler la dépense"
		explanation="La dépense reste visible comme annulée et ses écritures sont contre-passées."
	/>
</Card>
