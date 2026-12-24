<script lang="ts">
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import Pager from '#lib/components/ui/Pager.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import YearFilter from '#lib/components/YearFilter.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';
	import { isEnabled } from '#lib/domain/modules';

	let { data } = $props();
	const inventory = $derived(isEnabled('/inventaire', data.disabledModules));
</script>

<PageHeader
	title="Dépenses"
	description="Factures reçues des fournisseurs et notes de frais à rembourser."
>
	<Button href="/depenses/nouvelle">Ajouter une dépense</Button>
	{#if data.drafts}
		<Button href="/depenses/brouillons" variant="secondary">
			À compléter ({data.drafts})
		</Button>
	{/if}
</PageHeader>

<Card>
	<YearFilter years={data.years} selected={data.selected}>
		<SearchField
			label="Rechercher"
			placeholder="Fournisseur, objet, pièce, matériel…"
			value={data.search}
		/>
		<FilterSelect
			label="Catégorie"
			name="categorie"
			value={data.categoryId ?? ''}
			options={[['', 'Toutes'], ...data.categories.map((c): [number, string] => [c.id, c.label])]}
		/>
		<label class="flex gap-2 py-2">
			<input type="checkbox" name="a-payer" checked={data.unpaid} /> Seulement à payer
		</label>
	</YearFilter>
	<DataTable
		caption="Liste des dépenses"
		columns={[
			'Pièce',
			'Date',
			'Fournisseur et objet',
			'Catégorie',
			...(inventory ? ['Rattachée à'] : []),
			'Montant',
			'Statut'
		]}
		rows={data.pages.items}
		empty="Aucune dépense ne correspond."
	>
		{#snippet cells(p)}
			<td>
				<a id="depense-{p.id}" href={withOrigin(`/depenses/${p.id}`, `${here()}#depense-${p.id}`)}>
					{p.number}
				</a>
			</td>
			<td>{formatDate(p.invoiceDate)}</td>
			<td>{p.contact?.name ?? `Note de frais ${p.claimantName}`}<br />{p.label}</td>
			<td>
				{#each [...new Set(p.lines.length > 1 ? p.lines.map((line) => line.category.label) : [p.category.label])] as label, index (label)}
					{#if index}<br />{/if}{label}
				{/each}
			</td>
			{#if inventory}
				{@const names = data.links[p.id] ?? []}
				<td class="text-sm">
					{#if names.length}
						{names.slice(0, 3).join(', ')}{names.length > 3
							? ` et ${names.length - 3} autre${names.length > 4 ? 's' : ''}`
							: ''}
					{:else}
						<span class="text-muted">-</span>
					{/if}
				</td>
			{/if}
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
