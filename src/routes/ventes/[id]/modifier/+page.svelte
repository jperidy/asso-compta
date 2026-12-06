<script lang="ts">
	import SaleForm from '#lib/components/SaleForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={['/ventes?type=devis', 'Devis et factures']}
	title={data.sale.kind === 'QUOTE' ? 'Client et prestation' : 'Modifier le brouillon'}
/>
<Form>
	<SaleForm
		kind={data.sale.kind === 'QUOTE' ? 'QUOTE' : 'INVOICE'}
		contacts={data.contacts}
		categories={data.categories}
		issuer={data.issuer}
		scope={data.sale.kind === 'QUOTE' ? 'details' : 'full'}
		sale={data.sale}
	/>
	<Button>Enregistrer et relire</Button>
</Form>
