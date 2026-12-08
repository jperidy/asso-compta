<script lang="ts">
	import SaleForm from '#lib/components/SaleForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/ventes/${data.sale.id}`, 'Le document']}
	title={data.sale.kind === 'QUOTE' ? 'Client et prestation' : 'Modifier le brouillon'}
/>
<Form action="?/save">
	<SaleForm
		kind={data.sale.kind === 'QUOTE' ? 'QUOTE' : 'INVOICE'}
		contacts={data.contacts}
		categories={data.categories}
		issuer={data.issuer}
		scope={data.sale.kind === 'QUOTE' ? 'details' : 'full'}
		sale={data.sale}
	/>
	<div class="flex flex-wrap gap-2">
		<Button>Enregistrer et relire</Button>
		<Button href="/ventes/{data.sale.id}" variant="secondary">Annuler</Button>
	</div>
</Form>
<Confirm action="?/delete" label="Supprimer le brouillon" explanation="Action définitive." />
