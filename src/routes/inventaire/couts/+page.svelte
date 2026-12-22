<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
	const left = $derived(data.accounts.reduce((sum, row) => sum + row.remainingCents, 0));
</script>

<PageHeader
	back={['/inventaire/affectations', 'Coûts rattachés']}
	title="Coûts du matériel par exercice"
	description="Pour chaque famille, parc, ensemble et équipement : coût d’achat, valeur nette après amortissement, et frais de l’exercice (dépenses rattachées et coûts notés au journal des fiches). Un frais est daté du début de sa période de service, à défaut de la date de la facture."
/>

<FilterForm submit="Afficher">
	<label class="flex flex-col gap-1">
		<span class="font-medium">Exercice commencé en</span>
		<select name="annee" class={fullControl}>
			{#each data.years as year (year)}
				<option value={year} selected={year === data.year}>{year}</option>
			{/each}
		</select>
	</label>
</FilterForm>

<div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
	<StatTile
		label="Coût d’achat"
		cents={data.totals.purchaseCents}
		note="Matériel en service"
		icon="box"
	/>
	<StatTile
		label="Valeur nette"
		cents={data.totals.netCents}
		note="Après amortissement"
		icon="chart"
	/>
	<StatTile
		label="Frais de l’exercice"
		cents={data.totals.costCents}
		note="Entretien, réparations, carburant…"
		icon="wallet"
	/>
	<StatTile
		label="Pas encore rattaché"
		cents={left}
		note="Dépenses rattachables de l’exercice"
		icon="box"
	/>
</div>

<Card
	title="Par famille, parc, ensemble et équipement"
	description="Chaque ligne additionne tout ce qui est en dessous."
>
	<DataTable
		caption="Coûts par élément"
		columns={['Élément', 'Coût d’achat', 'Valeur nette', 'Frais de l’exercice']}
		rows={data.table}
		empty="Aucun coût rattaché sur cet exercice."
	>
		{#snippet cells(row)}
			<td class="px-3 py-2" style="padding-left:{0.75 + row.depth * 1.25}rem">
				<a href={row.href}>{row.label}</a>
			</td>
			<td class="px-3 py-2 text-right"><Money cents={row.purchaseCents} /></td>
			<td class="px-3 py-2 text-right"><Money cents={row.netCents} /></td>
			<td class="px-3 py-2 text-right"><Money cents={row.costCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card
	title="Contrôle par compte"
	description="Pour chaque compte de dépense rattachable : ce qui a été dépensé, ce qui est rattaché, ce que le journal d’une fiche a déjà pris, ce qui reste."
>
	<DataTable
		caption="Contrôle par compte"
		columns={['Compte', 'Dépensé', 'Rattaché', 'Au journal des fiches', 'Reste à rattacher']}
		rows={data.accounts}
		empty="Aucune dépense rattachable sur cet exercice."
	>
		{#snippet cells(row)}
			<td class="px-3 py-2">{row.accountCode === '0' ? '' : `${row.accountCode} - `}{row.label}</td>
			<td class="px-3 py-2 text-right"><Money cents={row.spentCents} /></td>
			<td class="px-3 py-2 text-right"><Money cents={row.allocatedCents} /></td>
			<td class="px-3 py-2 text-right"><Money cents={row.journalCents} /></td>
			<td class="px-3 py-2 text-right">
				<Money cents={row.remainingCents} />
				{#if row.remainingCents !== 0 && access.write && row.accountCode !== '0'}
					<a class="ml-2" href="/inventaire/affectations/nouvelle">Rattacher</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
