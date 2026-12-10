<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import { archiveKinds, type ArchiveKind } from '#lib/domain/archives';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();

	const exportHref = $derived(
		`/archives/export?${new URLSearchParams({ q: data.q, nature: data.kind, annee: data.year })}`
	);
</script>

<PageHeader
	title="Archives"
	description="Les opérations des années passées, pour les retrouver. Elles ne changent plus et ne comptent dans aucun total."
>
	<Button href={exportHref} variant="secondary">Exporter la recherche (CSV)</Button>
</PageHeader>

<Card>
	<FilterForm>
		<SearchField
			label="Rechercher"
			placeholder="Libellé, fournisseur, montant, numéro…"
			value={data.q}
		/>
		<FilterSelect
			label="Nature"
			name="nature"
			value={data.kind}
			options={[['', 'Toutes'], ...data.kinds.map(([id, label]): [string, string] => [id, label])]}
		/>
		<FilterSelect
			label="Année"
			name="annee"
			value={data.year}
			options={[['', 'Toutes'], ...data.years.map((y): [string, string] => [y, y])]}
		/>
	</FilterForm>
	<p class="text-muted text-sm">
		{data.pages.total} enregistrement{data.pages.total > 1 ? 's' : ''}, solde
		<Money cents={data.totalCents} />
	</p>
	<DataTable
		caption="Opérations archivées"
		columns={['Date', 'Nature', 'Libellé', 'Tiers et catégorie', 'Compte', 'Montant']}
		rows={data.pages.items}
		empty="Aucun enregistrement ne correspond."
	>
		{#snippet cells(r)}
			<td>{formatDate(r.date)}</td>
			<td><Badge text={archiveKinds[r.kind as ArchiveKind] ?? r.kind} /></td>
			<td>
				{r.label}
				{#if r.reference}<br /><span class="text-muted text-sm">{r.reference}</span>{/if}
				{#if r.note}<br /><span class="text-muted text-sm">{r.note}</span>{/if}
			</td>
			<td>{[r.party, r.category].filter(Boolean).join(' · ')}</td>
			<td>{r.account}</td>
			<td class="text-right"><Money cents={r.amountCents} /></td>
		{/snippet}
	</DataTable>
	<Pager pages={data.pages} />
</Card>
