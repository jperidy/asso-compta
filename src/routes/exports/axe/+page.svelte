<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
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
		{#if data.rows.length}
			<table class="w-full text-left">
				<caption class="sr-only">Résultat par {data.label}</caption>
				<thead>
					<tr>
						<th scope="col" class="py-2">{data.label}</th>
						<th scope="col" class="py-2 text-right">Recettes</th>
						<th scope="col" class="py-2 text-right">Dépenses</th>
						<th scope="col" class="py-2 text-right">Résultat</th>
					</tr>
				</thead>
				<tbody class="divide-line divide-y">
					{#each data.rows as row (row.name)}
						<tr>
							<th scope="row" class="py-2 font-medium">{row.name}</th>
							<td class="py-2 text-right"><Money cents={row.revenueCents} /></td>
							<td class="py-2 text-right"><Money cents={row.expenseCents} /></td>
							<td class="py-2 text-right font-semibold"><Money cents={row.resultCents} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<p class="text-muted">Rien sur cet exercice.</p>
		{/if}
	</Card>
{/if}
