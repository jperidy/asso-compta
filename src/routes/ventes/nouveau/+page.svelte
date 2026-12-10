<script lang="ts">
	import SaleForm from '#lib/components/SaleForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const quote = $derived(data.kind === 'QUOTE');
</script>

<PageHeader
	back={[`/ventes?type=${quote ? 'devis' : 'factures'}`, 'Liste']}
	title={quote ? 'Nouveau devis' : 'Nouvelle facture'}
/>
<p>
	{#if quote}
		Pour commencer : le client et la prestation. Vous estimerez ensuite vos coûts, poserez les
		produits et contrôlerez le prix, chaque étape pouvant être passée.
	{:else}
		Vous pourrez relire le document avant de le valider.
	{/if}
</p>

<Form>
	{#key data.kind}
		<SaleForm
			kind={data.kind}
			scope={quote ? 'details' : 'full'}
			contacts={data.contacts}
			categories={data.categories}
			issuer={data.issuer}
			axis={data.axis}
		/>
	{/key}
	<Button>{quote ? 'Continuer' : 'Enregistrer et relire'}</Button>
</Form>
