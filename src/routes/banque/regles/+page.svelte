<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { usualAccounts } from '#lib/domain/bank';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();

	const accountName = (code: string) =>
		code ? (usualAccounts[code] ?? `Compte ${code}`) : 'Aucune écriture';
</script>

<PageHeader
	back={['/banque', 'Banque']}
	title="Règles de classement"
	description="Réservez les règles aux flux sans facture (frais bancaires, salaires, échéances de prêt, subventions…). Les fournisseurs et les clients se règlent par leurs factures. Cliquez sur une règle pour la modifier."
>
	<Button href="/banque/regles/edition">Nouvelle règle</Button>
</PageHeader>

<Card title="Règles existantes">
	<FilterForm>
		<SearchField
			label="Rechercher une règle"
			placeholder="Texte du libellé, ex. EDF"
			value={data.search}
		/>
	</FilterForm>
	<DataTable
		caption="Règles de classement"
		columns={['Texte', 'Nature', 'Poste de budget']}
		rows={data.rules}
		empty="Aucune règle ne correspond."
		href={(rule) => `/banque/regles/edition?regle=${rule.id}`}
	>
		{#snippet cells(rule)}
			<td>
				<a href="/banque/regles/edition?regle={rule.id}">{rule.pattern}</a>
				{#if rule.minCents}
					<span class="text-muted block text-sm">à partir de {formatEuros(rule.minCents)}</span>
				{/if}
			</td>
			<td>{rule.category?.label ?? accountName(rule.accountCode)}</td>
			<td>{rule.budgetLine?.name ?? 'Automatique'}</td>
		{/snippet}
	</DataTable>
</Card>
