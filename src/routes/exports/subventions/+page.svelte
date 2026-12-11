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
	import { formatDate } from '#lib/domain/dates';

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
	<DataTable
		caption="Subventions"
		columns={['Subvention', 'Montant', 'Début', 'Durée', 'Reprise de l’exercice']}
		rows={data.rows}
		empty="Aucune subvention d’investissement suivie."
	>
		{#snippet cells(row)}
			<td>{row.label}</td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
			<td>{formatDate(row.startDate)}</td>
			<td>{row.years} an(s)</td>
			<td class="text-right"><Money cents={row.releaseCents} /></td>
		{/snippet}
	</DataTable>
	<p class="font-semibold">Total à reprendre : <Money cents={data.totalCents} /></p>
	{#if data.posted}
		<p>La reprise de cet exercice est comptabilisée.</p>
		{#if !data.year.closed}
			<Confirm
				action="?/cancel"
				label="Annuler la reprise"
				explanation="L’écriture est contre-passée ; vous pourrez la refaire."
			>
				<input type="hidden" name="year" value={data.year.id} />
			</Confirm>
		{/if}
	{:else if data.totalCents > 0 && !data.year.closed}
		<Form action="?/post">
			<input type="hidden" name="year" value={data.year.id} />
			<div><Button>Comptabiliser la reprise</Button></div>
		</Form>
	{/if}
</Card>
