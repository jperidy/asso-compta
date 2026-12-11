<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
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
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/ventes?type=devis', 'Devis']}
	title="Produits"
	description="Votre catalogue : prestations, stages, locations… à réutiliser dans les devis."
>
	{#if write}<Button href="/ventes/produits/nouveau">Ajouter un produit</Button>{/if}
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
				<span class="font-medium">Statut</span>
				<select name="etat" class={fullControl}>
					<option value="">Tous</option>
					<option value="actifs" selected={data.state === 'actifs'}>Proposés dans les devis</option>
					<option value="masques" selected={data.state === 'masques'}>Masqués</option>
				</select>
			</label>
		</FilterForm>
	{/if}
	{#if data.total}
		<DataTable
			caption="Catalogue des produits"
			columns={['Produit', 'Unité', 'Prix unitaire', 'Statut']}
			rows={data.products}
			empty="Aucun produit ne correspond."
		>
			{#snippet cells(product)}
				<td>
					{#if write}<a href="/ventes/produits/{product.id}">
							{product.name}
						</a>{:else}{product.name}{/if}
				</td>
				<td>{product.unit}</td>
				<td class="text-right"><Money cents={product.unitPriceCents} /></td>
				<td>
					{#if !product.active}<Badge text="Masqué" />{/if}
				</td>
			{/snippet}
		</DataTable>
	{:else}
		<p>
			Aucun produit pour le moment. Ajoutez-en un, ou gardez une ligne d’un devis pour plus tard.
		</p>
	{/if}
</Card>
