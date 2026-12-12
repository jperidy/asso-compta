<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
</script>

<PageHeader
	title="Résultat par {data.label || 'axe d’analyse'}"
	back={['/exports', 'Comptabilité']}
	description="Les dépenses et les ventes de l’exercice, rassemblées selon l’axe choisi sur chaque ligne."
/>

{#if !data.label}
	<Card title="Aucun axe n’est utilisé">
		<p>Nommez l’axe dans <a href="/reglages/axe">les réglages</a> pour suivre vos activités.</p>
	</Card>
{:else}
	<Card title="Exercice {data.year?.label}">
		<FilterForm>
			<label class="flex flex-col gap-1">
				<span class="font-medium">Exercice</span>
				<select name="exercice" class={fullControl}>
					{#each data.years as year (year.id)}
						<option value={year.id} selected={year.id === data.year?.id}>{year.label}</option>
					{/each}
				</select>
			</label>
		</FilterForm>
		<DataTable
			caption="Résultat par {data.label}"
			columns={[data.label, 'Recettes', 'Dépenses', 'Résultat']}
			rows={data.rows}
			empty="Rien sur cet exercice."
		>
			{#snippet cells(row)}
				<td class="font-medium">{row.name}</td>
				<td class="text-right"><Money cents={row.revenueCents} /></td>
				<td class="text-right"><Money cents={row.expenseCents} /></td>
				<td class="text-right font-semibold"><Money cents={row.resultCents} /></td>
			{/snippet}
		</DataTable>
	</Card>
{/if}
