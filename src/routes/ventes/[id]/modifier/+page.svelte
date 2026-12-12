<script lang="ts">
	import { actions } from '#lib/components/ui/styles';
	import SaleForm from '#lib/components/SaleForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';

	let { data } = $props();
</script>

<PageHeader
	back={[carry(`/ventes/${data.sale.id}`), 'Le document']}
	title={data.sale.kind === 'QUOTE' ? 'Client et prestation' : 'Modifier le brouillon'}
/>
<Form action="?/save">
	<SaleForm
		kind={data.sale.kind === 'QUOTE' ? 'QUOTE' : 'INVOICE'}
		contacts={data.contacts}
		categories={data.categories}
		issuer={data.issuer}
		axis={data.axis}
		scope={data.sale.kind === 'QUOTE' ? 'details' : 'full'}
		sale={data.sale}
	/>
	<div class={actions}>
		<Button>Enregistrer et relire</Button>
		<Button href={carry(`/ventes/${data.sale.id}`)} variant="secondary">Annuler</Button>
	</div>
</Form>
