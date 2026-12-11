<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	back={['/budget', 'Budget']}
	title="Hypothèses du budget"
	description="Les chiffres sur lesquels repose le budget : effectifs, tarifs, hausses. Ils sont conservés avec chaque version validée."
>
	<Button href="/budget/hypotheses/calculs" variant="secondary">Postes calculés</Button>
	{#if write}<Button href="/budget/hypotheses/nouveau">Ajouter une hypothèse</Button>{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Hypothèses"
		columns={['Nom', 'Valeur', 'Explication', 'Action']}
		rows={data.variables}
		empty="Aucune hypothèse."
	>
		{#snippet cells(variable)}
			<td class="font-medium">{variable.name}</td>
			<td class="whitespace-nowrap tabular-nums">
				{toDecimalString(variable.valueHundredths)}
				{variable.unit}
			</td>
			<td class="break-words">{variable.explanation}</td>
			<td>
				{#if write}
					<a href="/budget/hypotheses/{variable.id}">
						Modifier<span class="sr-only"> : {variable.name}</span>
					</a>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
