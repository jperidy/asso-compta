<script lang="ts">
	import TillProductForm from '#lib/components/TillProductForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';
</script>

<PageHeader back={['/comptoir/produits', 'Produits et tarifs']} title="Nouveau produit" />

<Card>
	<Form upload>
		<TillProductForm />
		<div class={actions}>
			<Button>Ajouter le produit</Button>
			<Button href="/comptoir/produits" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>
