<script lang="ts">
	import TillProductForm from '#lib/components/TillProductForm.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actions } from '#lib/components/ui/styles';

	let { data } = $props();
	const product = $derived(data.product);
</script>

<PageHeader back={['/comptoir/produits', 'Produits et tarifs']} title={product.name} />

<Card>
	<Form action="?/save" upload>
		{#key product.photoId}
			<TillProductForm {product} />
		{/key}
		<div class={actions}>
			<Button>Enregistrer</Button>
			<Button href="/comptoir/produits" variant="secondary">Annuler</Button>
		</div>
	</Form>
</Card>

<Card title="Retirer">
	<p class="text-sm">
		Les ventes déjà faites ne changent pas. Pour ne plus le vendre sans le perdre, décochez « En
		vente à la caisse ».
	</p>
	<div class="flex flex-col items-start gap-3">
		{#if product.photoId}
			<Confirm
				action="?/removePhoto"
				label="Retirer l’image"
				explanation="Le produit n’aura plus d’image."
			/>
		{/if}
		<Confirm
			action="?/delete"
			label="Supprimer le produit"
			explanation="Il disparaît aussi des devis à venir."
		/>
	</div>
</Card>
