<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { usualAccounts } from '#lib/domain/bank';
	import { formatEuros } from '#lib/domain/money';

	let { data } = $props();

	const accountName = (code: string) =>
		code ? (usualAccounts[code] ?? `Compte ${code}`) : 'Aucune écriture';
</script>

<PageHeader
	back={['/banque', 'Banque']}
	title="Règles de classement"
	description="Cliquez sur une règle pour la modifier."
>
	<Button href="/banque/regles/edition">Nouvelle règle</Button>
</PageHeader>

<Card title="Règles existantes">
	<FilterForm>
		<label class="flex min-w-72 flex-col gap-1">
			<span class="font-medium">Rechercher une règle</span>
			<input type="search" name="q" class={fullControl} defaultValue={data.search} />
		</label>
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
