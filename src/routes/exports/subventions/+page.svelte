<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';

	let { data } = $props();
</script>

<PageHeader
	title="Subventions d’investissement"
	back={['/exports', 'Comptabilité']}
	description="Une aide reçue pour du matériel durable est reprise en produit au rythme de l’usure de ce matériel."
>
	<Button href="/exports/subventions/nouvelle?exercice={data.year.id}">
		Ajouter une subvention
	</Button>
</PageHeader>

<Card title="Exercice {data.year.label}">
	<FilterForm>
		<label class="flex flex-col gap-1">
			<span class="font-medium">Exercice</span>
			<select name="exercice" class={fullControl}>
				{#each data.years as year (year.id)}
					<option value={year.id} selected={year.id === data.year.id}>{year.label}</option>
				{/each}
			</select>
		</label>
	</FilterForm>
	<p>
		Une seule écriture, datée de la fin de l’exercice : débit du compte 139, crédit du compte 747.
		La subvention elle-même est enregistrée au compte 131 quand elle est reçue.
	</p>
	{#if data.unlistedCents > 0}
		<p role="note">
			Le compte 131 porte <Money cents={data.unlistedCents} /> de plus que les subventions suivies ici
			: ajoutez celles qui manquent (tableau du cabinet) avant de passer la reprise.
		</p>
	{:else if data.unlistedCents < 0}
		<p role="note">
			Les subventions suivies ici dépassent le compte 131 de <Money cents={-data.unlistedCents} /> : une
			aide n’est pas encore enregistrée, ou elle l’est dans un autre compte.
		</p>
	{/if}
	{#if data.releasedGapCents}
		<p role="note">
			Le compte 139 et les montants déjà repris des fiches diffèrent de
			<Money cents={Math.abs(data.releasedGapCents)} /> : complétez « Déjà repris » sur les subventions
			anciennes.
		</p>
	{/if}
	<DataTable
		caption="Subventions"
		columns={['Subvention', 'Montant', 'Déjà repris', 'Reprise de l’exercice', 'Reste à reprendre']}
		rows={data.rows}
		empty="Aucune subvention d’investissement suivie."
	>
		{#snippet cells(row)}
			<td>
				<a href="/exports/subventions/{row.id}">{row.label}</a>
				{#if row.warnings.length}
					<span class="text-muted block text-sm">
						{row.warnings.length} point{row.warnings.length > 1 ? 's' : ''} à compléter
					</span>
				{/if}
			</td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
			<td class="text-right"><Money cents={row.beforeCents} /></td>
			<td class="text-right"><Money cents={row.releaseCents} /></td>
			<td class="text-right"><Money cents={row.leftCents} /></td>
		{/snippet}
	</DataTable>
	<p class="font-semibold">Total à reprendre : <Money cents={data.totalCents} /></p>
	{#if data.posted}
		<p>La reprise de cet exercice est comptabilisée.</p>
		{#if data.stale}
			<p role="note">
				Une subvention a changé ou a été ajoutée depuis :
				{data.year.closed
					? 'l’écart sera repris sur l’exercice ouvert.'
					: 'annulez la reprise, puis refaites-la.'}
			</p>
		{/if}
		{#if !data.year.closed}
			<Confirm
				action="?/cancel"
				label="Annuler la reprise"
				explanation="L’écriture est contre-passée ; vous pourrez la refaire."
			>
				<input type="hidden" name="year" value={data.year.id} />
			</Confirm>
		{/if}
	{:else if data.totalCents !== 0 && !data.year.closed}
		<Form action="?/post">
			<input type="hidden" name="year" value={data.year.id} />
			<div><Button>Comptabiliser la reprise</Button></div>
		</Form>
	{/if}
</Card>
