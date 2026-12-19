<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Confirm from '#lib/components/ui/Confirm.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const write = $derived(access.write);
</script>

<PageHeader
	back={[`/budget/hypotheses?annee=${data.year}`, `Hypothèses ${data.year}`]}
	title="Postes calculés {data.year}"
	description="Un poste peut se calculer en multipliant une quantité par un prix, tous deux pris dans les hypothèses : changer l’hypothèse met le budget à jour."
>
	{#if write}
		<Button href="/budget/hypotheses/calculs/nouveau?annee={data.year}">Calculer un poste</Button>
	{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Postes calculés"
		columns={['Poste', 'Quantité', 'Prix', 'Montant', 'Action']}
		rows={data.formulas}
		empty="Aucun poste calculé pour cette année."
	>
		{#snippet cells(row)}
			<td class="font-medium">{row.line.name}</td>
			<td>
				{row.quantityVariable?.name} ({toDecimalString(row.quantityVariable?.valueHundredths ?? 0)})
			</td>
			<td>
				{row.priceVariable?.name} ({toDecimalString(row.priceVariable?.valueHundredths ?? 0)} €)
			</td>
			<td class="text-right"><Money cents={row.amountCents ?? 0} /></td>
			<td>
				{#if write}
					<Confirm
						action="?/remove"
						label="Retirer le calcul"
						explanation="Le montant reste tel quel, mais ne suit plus les hypothèses."
					>
						<input type="hidden" name="year" value={row.year} />
						<input type="hidden" name="lineId" value={row.lineId} />
					</Confirm>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
