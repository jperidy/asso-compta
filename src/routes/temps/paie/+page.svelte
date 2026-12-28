<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	title="Fiches navettes, {data.title.toLowerCase()}"
	description="Les éléments de paie du mois, à transmettre au cabinet comptable. Validez chaque fiche, puis transmettez son PDF : rien n’est envoyé automatiquement."
>
	{#if data.sheets.length}
		<Button href="/temps/paie/pdf?mois={data.month}" download>
			Télécharger toutes les fiches (PDF)
		</Button>
	{/if}
</PageHeader>

<nav aria-label="Mois" class="flex flex-wrap gap-3">
	<Button href="/temps/paie?mois={data.before.month}" variant="secondary">
		← {data.before.title}
	</Button>
	<Button href="/temps/paie?mois={data.after.month}" variant="secondary">
		{data.after.title} →
	</Button>
</nav>

<Card>
	<DataTable
		caption="Fiches du mois"
		columns={['Personne', 'Heures', 'À vérifier', 'État']}
		rows={data.sheets}
		empty="Personne n’a de contrat ce mois-là."
	>
		{#snippet cells(sheet)}
			<td class="font-medium"><a href="/temps/paie/{sheet.id}/{data.month}">{sheet.name}</a></td>
			<td>{sheet.hours}</td>
			<td>
				{#if sheet.missing}
					<span class="text-red-800">{sheet.missing} journée(s) passée(s) sans heures saisies</span>
				{:else if sheet.changes}
					{sheet.changes} changement(s) depuis la validation
				{:else if sheet.planned && !sheet.closedOn}
					{sheet.planned} journée(s) à venir, comptées comme prévu
				{:else}
					Rien
				{/if}
			</td>
			<td>
				{#if sheet.closedOn}
					<Badge tone="good" text="Validée le {formatDate(sheet.closedOn)}" />
				{:else}
					<Badge tone="warning" text="À valider" />
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
