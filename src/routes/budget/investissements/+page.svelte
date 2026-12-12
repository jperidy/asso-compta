<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import YearSelect from '#lib/components/YearSelect.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { matchesText } from '#lib/domain/search';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { investmentTotal } from '#lib/domain/budget';

	let { data } = $props();

	const write = $derived(canWrite(data.user?.role));
	const rows = [
		['Investissements (matériel amorti)', 'assetCents'],
		['Petit matériel (charges)', 'expenseCents'],
		['Amortissement annuel de ces achats', 'depreciationCents'],
		['Non validé, hors total', 'rejectedCents']
	] as const;
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Plan d’investissement"
	description="Les achats prévus sur cinq ans. Ce plan ne crée aucune écriture."
>
	<Button href="/budget" variant="secondary">Retour au budget</Button>
	{#if write}
		<Button href="/budget/investissements/nouveau?depuis={data.from}">Ajouter un achat</Button>
	{/if}
</PageHeader>

<YearSelect name="depuis" years={data.years} selected={data.from} />

<Card title="Synthèse sur cinq ans">
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="relative overflow-x-auto" role="region" aria-label="Synthèse" tabindex="0">
		<table class="w-full">
			<caption class="sr-only">Montants par année</caption>
			<thead>
				<tr class="border-line border-b">
					<th scope="col" class="px-2 text-left">En euros</th>
					{#each data.plan as column (column.year)}
						<th scope="col" class="px-2 text-right">{column.year}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as [label, key] (key)}
					<tr class="border-line border-b">
						<th scope="row" class="px-2 py-2 text-left font-normal">{label}</th>
						{#each data.plan as column (column.year)}
							<td class="px-2 text-right"><Money cents={column[key]} /></td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</Card>

<Card title="Achats prévus">
	<FilterForm>
		<input type="hidden" name="depuis" value={data.from} />
		<SearchField
			label="Rechercher"
			placeholder="Famille, désignation, financement…"
			value={data.search}
		/>
	</FilterForm>
	<DataTable
		caption="Achats prévus"
		columns={['Année', 'Famille et désignation', 'Quantité', 'Montant', 'Financement', 'Actions']}
		rows={data.items.filter(
			(i) => i.year >= data.from && matchesText(data.search, i.family, i.label, i.funding)
		)}
		empty="Aucun achat prévu ne correspond."
	>
		{#snippet cells(row)}
			<td>{row.year}{row.quarter ? ` T${row.quarter}` : ''}</td>
			<td>
				<strong>{row.family}</strong><br />{row.label}
				{#if !row.isAsset}<Badge text="Charge" />{/if}
				{#if !row.approved}<Badge tone="warning" text="Non validé" />{/if}
			</td>
			<td class="text-right">{row.quantity}</td>
			<td class="text-right">
				<Money cents={investmentTotal(row)} />
				{#if row.realizedCents}
					<span class="text-muted block text-sm">
						Réalisé : <Money cents={row.realizedCents} />
					</span>
				{/if}
			</td>
			<td>{row.funding}</td>
			<td>
				{#if write}
					<a href="/budget/investissements/{row.id}?depuis={data.from}">
						Modifier<span class="sr-only"> : {row.label} {row.year}</span>
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
