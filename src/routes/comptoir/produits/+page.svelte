<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { canWrite } from '#lib/domain/permissions';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/comptoir', 'Caisse enregistreuse']}
	title="Produits de la caisse"
	description="Leur nom, leur prix et l’image que voit la personne qui vend."
>
	{#if write}<Button href="/comptoir/produits/nouveau">Nouveau produit</Button>{/if}
</PageHeader>

<Card>
	{#if data.products.length}
		<ul class="divide-line divide-y">
			{#each data.products as product (product.id)}
				<li class="flex items-center gap-3 py-3">
					{#if product.photoId}
						<img
							src="/pieces/{product.photoId}"
							alt=""
							loading="lazy"
							class="size-16 shrink-0 rounded-lg object-cover"
						/>
					{:else}
						<span class="bg-surface text-muted grid size-16 shrink-0 place-items-center rounded-lg">
							<Icon name="box" />
						</span>
					{/if}
					<span class="min-w-0 flex-1">
						<span class="block font-medium break-words">{product.name}</span>
						<span class="text-muted block text-sm">
							<Money cents={product.unitPriceCents} /> · {product.unit}
						</span>
						{#if !product.atCounter}<Badge text="Pas à la caisse" />{/if}
					</span>
					{#if write}
						<Button
							href="/comptoir/produits/{product.id}"
							variant="secondary"
							aria-label="Modifier : {product.name}"
						>
							Modifier
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p>Aucun produit pour le moment.</p>
	{/if}
</Card>
