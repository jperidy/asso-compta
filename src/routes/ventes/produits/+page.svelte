<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	title="Produits et tarifs"
	description="Un seul catalogue, pour les devis{data.till ? ' et pour la caisse' : ''}."
>
	{#if write}<Button href="{data.base}/nouveau">Ajouter un produit</Button>{/if}
</PageHeader>

<Card>
	<p class="text-sm">
		Changer le prix d’un produit s’applique aux prochains devis. Les devis déjà rédigés gardent le
		prix qu’ils avaient.
	</p>
	{#if data.total}
		<FilterForm>
			<SearchField label="Rechercher" placeholder="Nom du produit ou unité…" value={data.search} />
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Proposé</span>
				<select name="etat" class={fullControl}>
					<option value="">Tous</option>
					<option value="actifs" selected={data.state === 'actifs'}>Dans les devis</option>
					{#if data.till}
						<option value="caisse" selected={data.state === 'caisse'}>À la caisse</option>
					{/if}
					<option value="masques" selected={data.state === 'masques'}>Nulle part (masqués)</option>
				</select>
			</label>
		</FilterForm>
	{/if}
	{#if data.total}
		<DataTable
			caption="Catalogue des produits"
			columns={['Produit', 'Unité', 'Prix unitaire', 'Proposé']}
			rows={data.products}
			empty="Aucun produit ne correspond."
		>
			{#snippet cells(product)}
				<td>
					{#if write}<a href="{data.base}/{product.id}">
							{product.name}
						</a>{:else}{product.name}{/if}
				</td>
				<td>{product.unit}</td>
				<td class="text-right"><Money cents={product.unitPriceCents} /></td>
				<td>
					{#if product.active}<Badge text="Devis" tone="info" />{/if}
					{#if data.till && product.atCounter}<Badge text="Caisse" tone="good" />{/if}
					{#if !product.active && !(data.till && product.atCounter)}<Badge text="Masqué" />{/if}
				</td>
			{/snippet}
		</DataTable>
	{:else}
		<p>
			Aucun produit pour le moment. Ajoutez-en un, ou gardez une ligne d’un devis pour plus tard.
		</p>
	{/if}
</Card>
