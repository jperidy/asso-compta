<script lang="ts">
	import Costing from '#lib/components/Costing.svelte';
	import QuoteSteps from '#lib/components/QuoteSteps.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader
	back={[`/ventes/${data.sale.id}`, 'Retour au devis']}
	title="Estimons vos coûts"
	description="{data.sale.client} · {data.sale.subject}"
/>
<QuoteSteps saleId={data.sale.id} current="couts" costing done={data.done} />

<Card
	title="Les moyens mobilisés"
	description="Personnes, matériel, frais : on en déduit le prix minimum. Facultatif, réservé à ceux qui préparent les devis, et rien de ceci ne figure sur le devis."
>
	<Form>
		<Costing costing={data.costing} />
		<div class="flex flex-wrap items-center gap-3">
			<Button>Enregistrer et continuer</Button>
			<a href="/ventes/{data.sale.id}/preparer/produits">Passer cette étape</a>
		</div>
	</Form>
</Card>
