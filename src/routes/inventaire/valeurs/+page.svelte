<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatTile from '#lib/components/ui/StatTile.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	back={['/inventaire', 'Inventaire']}
	title="Valeurs et amortissements"
	description="Calcul indicatif, sans écriture comptable : les comptes de l’expert-comptable font foi."
>
	<Button href="/inventaire/valeurs/cabinet?annee={data.year}" variant="secondary" download>
		Export pour le cabinet
	</Button>
	<Button href="/inventaire/valeurs/export?annee={data.year}" variant="secondary" download>
		Exporter (CSV)
	</Button>
	{#if write}
		<Button href="/inventaire/valeurs/rapprochement" variant="secondary">
			Rapprocher avec le cabinet
		</Button>
	{/if}
</PageHeader>

<p class="text-muted">
	Cette page sert au cabinet : amortissements, export, rapprochement. Une valeur se saisit sur la
	fiche du matériel (« Ajouter un achat » ou « Partir d’une facture ») ; ici, cliquez une ligne pour
	la corriger.
</p>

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

<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
	<StatTile
		label="Valeur d’achat"
		cents={data.totals.amountCents}
		note="{data.rows.length} valeur(s)"
		icon="box"
	/>
	<StatTile
		label="Amortissement de l’exercice"
		cents={data.totals.yearCents}
		note="D’après l’inventaire"
		icon="chart"
	/>
	<StatTile
		label="Reste à amortir"
		cents={data.totals.netCents}
		note="À la fin de l’exercice"
		icon="wallet"
	/>
</div>

{#if data.booked !== null}
	<p>
		Amortissement saisi au budget pour {data.year} : <Money cents={data.booked} />. Écart avec
		l’inventaire : <Money cents={data.booked - data.totals.yearCents} />.
	</p>
{/if}
{#if data.undated}
	<p>{data.undated} valeur(s) sans date ne sont pas amorties : complétez leur date.</p>
{/if}

<Card>
	<DataTable
		caption="Tableau des amortissements"
		columns={['Libellé', 'Date', 'Durée', 'Valeur', 'Dotation', 'Cumul', 'Reste']}
		rows={data.rows}
		empty="Aucune valeur pour cet exercice."
	>
		{#snippet cells(line)}
			<td>
				{#if write}<a href="/inventaire/valeurs/{line.id}">{line.label}</a>{:else}{line.label}{/if}
				<span class="text-muted block text-sm">
					{#if line.shares.length === 1 && line.shares[0]!.equipment.name === line.label}
						<a href="/inventaire/{line.shares[0]!.equipmentId}">
							Voir la fiche<span class="sr-only"> : {line.label}</span>
						</a>
					{:else if line.shares.length === 1}
						<a href="/inventaire/{line.shares[0]!.equipmentId}">{line.shares[0]!.equipment.name}</a>
					{:else if line.shares.length}
						{line.shares.length} fiches
					{:else}
						Sans fiche{line.family && ` · ${line.family}`}
					{/if}
				</span>
			</td>
			<td>{line.date && formatDate(line.date)}</td>
			<td class="whitespace-nowrap">{line.years ? `${line.years} an(s)` : '-'}</td>
			<td class="text-right"><Money cents={line.amountCents} /></td>
			<td class="text-right"><Money cents={line.yearCents} /></td>
			<td class="text-right"><Money cents={line.cumulatedCents} /></td>
			<td class="text-right"><Money cents={line.netCents} /></td>
		{/snippet}
	</DataTable>
</Card>
