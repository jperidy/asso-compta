<script lang="ts">
	import ProductFields from '#lib/components/ProductFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
</script>

<PageHeader back={['/ventes/produits', 'Produits']} title={data.product.name} />
<Card
	description="Un nouveau prix s’applique aux prochains devis, et à un devis en cours quand vous y ajoutez ce produit. Les lignes déjà posées dans un devis ne changent pas."
>
	<Form action="?/save">
		<ProductFields product={data.product} />
		<div><Button>Enregistrer</Button></div>
	</Form>
</Card>
<Card title="Supprimer">
	<p>
		Les devis déjà rédigés ne sont pas touchés. Pour ne plus le proposer sans le perdre, masquez-le.
	</p>
	<Confirm
		action="?/delete"
		label="Supprimer le produit"
		explanation="Action définitive."
		context={data.product.name}
	/>
</Card>
