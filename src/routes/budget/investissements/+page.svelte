<script lang="ts">
	import { button } from '#lib/components/ui/styles';
	import YearSelect from '#lib/components/YearSelect.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { matchesText } from '#lib/domain/search';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { investmentTotal } from '#lib/domain/budget';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();

	const item = $derived(data.editing);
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
</PageHeader>

<YearSelect name="depuis" years={data.years} selected={data.from} />

<Card title="Synthèse sur cinq ans">
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="overflow-x-auto" role="region" aria-label="Synthèse" tabindex="0">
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
			<td class="text-right"><Money cents={investmentTotal(row)} /></td>
			<td>{row.funding}</td>
			<td>
				<div class="flex flex-wrap gap-2">
					<a
						class="{button} bg-white"
						href="?depuis={data.from}&modifier={row.id}#ligne"
						aria-label="Modifier {row.label} {row.year}"
					>
						Modifier
					</a>
					<Form action="?/remove">
						<input type="hidden" name="item" value={row.id} />
						<Button variant="danger" aria-label="Supprimer {row.label} {row.year}">
							Supprimer
						</Button>
					</Form>
				</div>
			</td>
		{/snippet}
	</DataTable>
</Card>

<div id="ligne">
	<Card title={item ? 'Modifier un achat' : 'Ajouter un achat'}>
		{#key item?.id}
			<Form action="?/save">
				<input type="hidden" name="item" value={item?.id ?? ''} />
				<div class="grid gap-3 sm:grid-cols-3">
					<Field label="Famille" name="family" value={item?.family} required />
					<Field label="Désignation" name="label" value={item?.label} required />
					<Field
						label="Nature"
						name="nature"
						options={[
							['asset', 'Investissement'],
							['expense', 'Charge (petit matériel)']
						]}
						value={item && !item.isAsset ? 'expense' : 'asset'}
					/>
					<Field
						label="Année"
						name="year"
						format="integer"
						value={item?.year ?? data.from}
						required
					/>
					<Field label="Trimestre" name="quarter" format="integer" value={item?.quarter ?? ''} />
					<Field
						label="Quantité"
						name="quantity"
						format="integer"
						value={item?.quantity ?? 1}
						required
					/>
					<Field
						label="Prix unitaire (€)"
						name="unitPrice"
						format="decimal"
						value={item ? toDecimalString(item.unitPriceCents) : ''}
						required
					/>
					<Field label="Financement" name="funding" value={item?.funding} />
					<Field
						label="Durée d’amortissement (ans)"
						name="depreciationYears"
						format="integer"
						value={item?.depreciationYears ?? 5}
						required
					/>
					<Field label="Priorité" name="priority" format="integer" value={item?.priority ?? ''} />
				</div>
				<label class="flex gap-2">
					<input type="checkbox" name="approved" checked={item?.approved ?? true} /> Validé
				</label>
				<div><Button>Enregistrer l’achat</Button></div>
			</Form>
		{/key}
	</Card>
</div>
