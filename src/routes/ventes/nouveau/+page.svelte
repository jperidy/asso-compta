<script lang="ts">
	import SaleForm from '#lib/components/SaleForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/ventes?type=${data.kind === 'QUOTE' ? 'devis' : 'factures'}`, 'Liste']}
	title={data.kind === 'QUOTE' ? 'Nouveau devis' : 'Nouvelle facture'}
/>
<p>Vous pourrez relire le document avant de le valider.</p>

<Form>
	{#key data.kind}
		<SaleForm
			kind={data.kind}
			contacts={data.contacts}
			categories={data.categories}
			issuer={data.issuer}
			costing={data.costing}
		/>
	{/key}
	<Button>Enregistrer et relire</Button>
</Form>
