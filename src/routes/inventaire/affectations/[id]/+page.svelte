<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, origin } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { kindNames, targetKey } from '#lib/domain/allocation';
	import { originLabel } from '#lib/domain/navigation';

	let { data } = $props();
	const row = $derived(data.allocation);
	const base = $derived(`/inventaire/affectations/${row.id}`);
	const back = $derived(origin() ?? '/inventaire/affectations');
	const targetLink = $derived(
		row.targetKind === 'EQUIPMENT'
			? `/inventaire/${row.targetId}`
			: row.targetKind === 'ASSEMBLY'
				? `/inventaire/ensembles/${row.targetId}`
				: `/inventaire/groupe/${targetKey(row.targetKind, row.targetId)}`
	);
</script>

<PageHeader
	back={[back, origin() ? originLabel(back) : 'Coûts rattachés']}
	title="Coût rattaché"
	description={row.purchase?.label ?? row.transaction?.label}
>
	{#if access.write}
		<Button href={carry(`${base}/repartition`)} variant="secondary">Ajuster la répartition</Button>
		<Button href={carry(`${base}/modifier`)} variant="secondary">Modifier</Button>
	{/if}
</PageHeader>

<Card>
	<p>
		<strong><Money cents={row.amountCents} /></strong> de « {row.category} » sur
		{#if row.purchase}
			la dépense <a href="/depenses/{row.purchase.id}">{row.purchase.number}</a>
			({formatDate(row.purchase.invoiceDate)})
		{:else if row.transaction}
			le débit bancaire « {row.transaction.label} » du {formatDate(row.transaction.date)}
		{/if}
		, rattachés à
		{#if row.targetKind === 'SELECTION'}
			une sélection de {row.shares.length} matériel{row.shares.length > 1 ? 's' : ''}.
		{:else if row.targetName !== 'Cible supprimée'}
			{kindNames[row.targetKind].toLowerCase()} <a href={targetLink}>{row.targetName}</a>.
		{:else}
			une cible supprimée.
		{/if}
	</p>
	{#if row.label}<p class="text-muted">{row.label}</p>{/if}
</Card>

<Card title="Répartition">
	<DataTable
		caption="Répartition par fiche"
		columns={['Matériel', 'Part']}
		rows={row.shares}
		empty="Aucune fiche."
	>
		{#snippet cells(share)}
			<td class="px-3 py-2"><a href="/inventaire/{share.equipmentId}">{share.name}</a></td>
			<td class="px-3 py-2 text-right"><Money cents={share.amountCents} /></td>
		{/snippet}
	</DataTable>
</Card>
