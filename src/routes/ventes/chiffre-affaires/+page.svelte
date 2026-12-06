<script lang="ts">
	import YearFilter from '#lib/components/YearFilter.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { receiptMethods } from '#lib/domain/labels';

	let { data } = $props();
	const share = (cents: number) =>
		data.totalCents ? `${((cents / data.totalCents) * 100).toFixed(1).replace('.', ',')} %` : '';
</script>

<PageHeader title="Chiffre d’affaires">
	<Button href="/ventes/chiffre-affaires/export?exercice={data.selected}" variant="secondary">
		Télécharger le détail (CSV)
	</Button>
</PageHeader>

<Card
	title="Total : {data.selected}"
	description="Les factures comptent à leur date, avoirs déduits. Chaque ligne garde son type de produit et son compte."
>
	<YearFilter years={data.years} selected={data.selected} />
	<p class="text-2xl font-bold"><Money cents={data.totalCents} /></p>
</Card>

<Card title="Par type de produit">
	<DataTable
		caption="Chiffre d’affaires par type de produit"
		columns={['Type de produit', 'Lignes', 'Montant', 'Part']}
		rows={data.byType}
		empty="Aucune facture sur cet exercice."
	>
		{#snippet cells(row)}
			<td>{row.key}</td>
			<td>{row.count}</td>
			<td class="text-right"><Money cents={row.totalCents} /></td>
			<td class="text-right">{share(row.totalCents)}</td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Par compte">
	<DataTable
		caption="Chiffre d’affaires par compte"
		columns={['Compte', 'Lignes', 'Montant', 'Part']}
		rows={data.byAccount}
		empty="Aucune facture sur cet exercice."
	>
		{#snippet cells(row)}
			<td>{row.key}</td>
			<td>{row.count}</td>
			<td class="text-right"><Money cents={row.totalCents} /></td>
			<td class="text-right">{share(row.totalCents)}</td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Par mois et par type de produit">
	<DataTable
		caption="Chiffre d’affaires par mois et par type de produit"
		columns={['Mois', ...data.types, 'Total']}
		rows={data.monthly}
		empty="Aucune facture sur cet exercice."
	>
		{#snippet cells(row)}
			<td>{row.month}</td>
			{#each row.cells as cents, index (index)}
				<td class="text-right"><Money {cents} /></td>
			{/each}
			<td class="text-right font-semibold"><Money cents={row.totalCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card title="Produits les plus vendus">
	<DataTable
		caption="Produits les plus vendus"
		columns={['Produit', 'Lignes', 'Montant']}
		rows={data.topProducts}
		empty="Aucune facture sur cet exercice."
	>
		{#snippet cells(row)}
			<td>{row.key}</td>
			<td>{row.count}</td>
			<td class="text-right"><Money cents={row.totalCents} /></td>
		{/snippet}
	</DataTable>
</Card>

<Card
	title="Encaissé par mode de paiement"
	description="Les paiements reçus sur l’exercice, qu’ils concernent ou non des factures de l’exercice."
>
	<DataTable
		caption="Encaissements par mode de paiement"
		columns={['Mode', 'Paiements', 'Montant']}
		rows={data.received}
		empty="Aucun paiement enregistré."
	>
		{#snippet cells(row)}
			<td>{receiptMethods[row.method]}</td>
			<td>{row.count}</td>
			<td class="text-right"><Money cents={row.totalCents} /></td>
		{/snippet}
	</DataTable>
</Card>
