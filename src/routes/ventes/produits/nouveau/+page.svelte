<script lang="ts">
	import ProductFields from '#lib/components/ProductFields.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader back={['/ventes/produits', 'Produits']} title="Nouveau produit" />
<Card>
	<Form>
		<ProductFields />
		<div><Button>Ajouter au catalogue</Button></div>
	</Form>
</Card>
