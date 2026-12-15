<script lang="ts">
	import { isAdmin } from '#lib/domain/permissions';
	import SaleStatus from '#lib/components/SaleStatus.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { salesStatuses } from '#lib/domain/labels';
	import { isEnabled } from '#lib/domain/modules';
	import { saleReference } from '#lib/domain/sales';
	import YearFilter from '#lib/components/YearFilter.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';

	let { data } = $props();
	const quotes = $derived(data.kind === 'QUOTE');
	const importing = $derived(
		isAdmin(data.user) && isEnabled('/ventes/import', data.disabledModules)
	);
	const type = $derived(quotes ? 'devis' : 'factures');
</script>

<PageHeader title={quotes ? 'Devis' : 'Factures clients et avoirs'}>
	{#if quotes}<Button href="/ventes/produits" variant="secondary">Produits</Button>{:else}<Button
			href="/ventes/chiffre-affaires"
			variant="secondary"
		>
			Chiffre d’affaires
		</Button>{#if importing}
			<Button href="/ventes/import" variant="secondary">Importer des ventes</Button>
		{/if}{/if}
	<Button href="/ventes/nouveau?type={type}">
		{quotes ? 'Créer un devis' : 'Créer une facture client'}
	</Button>
</PageHeader>

<Card>
	<YearFilter years={data.years} selected={data.selected}>
		<input type="hidden" name="type" value={type} />
		<SearchField label="Rechercher" placeholder="Client, objet, numéro…" value={data.search} />
		<label class="flex flex-col gap-1">
			<span class="font-medium">Statut</span>
			<select name="statut" class={fullControl}>
				<option value="">Tous</option>
				{#each Object.entries(salesStatuses) as [value, label] (value)}
					<option {value} selected={value === data.status}>{label}</option>
				{/each}
			</select>
		</label>
	</YearFilter>
	<DataTable
		caption={quotes ? 'Liste des devis' : 'Liste des factures'}
		columns={['Numéro', 'Date', 'Client et objet', 'Total', 'Statut']}
		rows={data.sales}
		empty="Aucun document ne correspond."
	>
		{#snippet cells(sale)}
			<td><a href={withOrigin(`/ventes/${sale.id}`, here())}>{saleReference(sale)}</a></td>
			<td>{formatDate(sale.issueDate)}</td>
			<td>{sale.contact.name}<br />{sale.subject}</td>
			<td class="text-right">
				<Money cents={sale.kind === 'CREDIT_NOTE' ? -sale.totalCents : sale.totalCents} />
			</td>
			<td><SaleStatus status={sale.status} /></td>
		{/snippet}
	</DataTable>
</Card>
