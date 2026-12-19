<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import YearSelect from '#lib/components/YearSelect.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	title="Hypothèses {data.year}"
	description="Les chiffres sur lesquels repose le budget {data.year} : effectifs, tarifs, hausses. Chaque année a les siennes ; un budget validé en garde une copie."
>
	<Button href="/budget/hypotheses/calculs?annee={data.year}" variant="secondary">
		Postes calculés
	</Button>
	{#if write}<Button href="/budget/hypotheses/nouveau?annee={data.year}">
			Ajouter une hypothèse
		</Button>{/if}
</PageHeader>

<YearSelect name="annee" years={data.years} selected={data.year} />

{#if write && !data.variables.length && data.previousCount}
	<Card
		title="Préparer le budget {data.year}"
		description="Aucune hypothèse en {data.year}. Reprenez celles de {data.year -
			1} comme point de départ, puis ajustez-les une à une : {data.year - 1} n’est pas modifié."
	>
		<Form action="?/copy">
			<input type="hidden" name="from" value={data.year - 1} />
			<input type="hidden" name="to" value={data.year} />
			<div><Button>Reprendre les hypothèses de {data.year - 1}</Button></div>
		</Form>
	</Card>
{/if}

<Card>
	<DataTable
		caption="Hypothèses {data.year}"
		columns={['Nom', 'Valeur', 'Explication', 'Action']}
		rows={data.variables}
		empty="Aucune hypothèse en {data.year}."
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
