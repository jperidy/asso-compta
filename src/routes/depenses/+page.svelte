<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import YearFilter from '#lib/components/YearFilter.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader title="Dépenses">
	<Button href="/depenses/nouvelle">Ajouter une dépense</Button>
</PageHeader>

<Card>
	<YearFilter years={data.years} selected={data.selected}>
		<label class="flex gap-2 py-2">
			<input type="checkbox" name="a-payer" checked={data.unpaid} /> Seulement à payer
		</label>
	</YearFilter>
	<DataTable
		caption="Liste des dépenses"
		columns={['Pièce', 'Date', 'Fournisseur et objet', 'Catégorie', 'Montant', 'Statut']}
		rows={data.pages.items}
	>
		{#snippet cells(p)}
			<td><a href="/depenses/{p.id}">{p.number}</a></td>
			<td>{formatDate(p.invoiceDate)}</td>
			<td>{p.contact?.name ?? `Note de frais ${p.claimantName}`}<br />{p.label}</td>
			<td>{p.category.label}</td>
			<td class="text-right"><Money cents={p.amountCents} /></td>
			<td>
				{#if p.cancelledAt}
					<Badge text="Annulée" />
				{:else if p.paymentDate}
					<Badge tone="good" text="Payée le {formatDate(p.paymentDate)}" />
				{:else}
					<Badge tone="warning" text="À payer" />
				{/if}
				{#if !p._count.attachments && p.invoiceDate >= data.receiptsFrom}<Badge
						text="Sans justificatif"
					/>{/if}
			</td>
		{/snippet}
	</DataTable>
	<Pager pages={data.pages} />
</Card>
