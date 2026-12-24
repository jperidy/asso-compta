<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';
	import { formatDate } from '#lib/domain/dates';
	import { kindNames } from '#lib/domain/allocation';

	let { data } = $props();
</script>

<PageHeader
	title="Coûts rattachés"
	description="Les parts de dépenses mises sur du matériel, un ensemble, un parc ou une famille. Cela sert au suivi : les écritures comptables ne changent pas."
>
	<Button href={carry('/inventaire/couts')} variant="secondary">Coûts par exercice</Button>
	{#if access.write}
		<Button href={withOrigin('/inventaire/affectations/nouvelle', here())}>
			Rattacher une dépense
		</Button>
	{/if}
</PageHeader>

<Card>
	<DataTable
		caption="Coûts rattachés"
		columns={['Dépense', 'Nature', 'Rattaché à', 'Montant']}
		rows={data.allocations}
		empty="Aucune dépense n’est encore rattachée à du matériel."
	>
		{#snippet cells(row)}
			<td class="px-3 py-2">
				<a href={withOrigin(`/inventaire/affectations/${row.id}`, here())}>
					{row.purchase?.label ?? row.transaction?.label}
				</a>
				<span class="text-muted block text-xs">
					{formatDate(row.purchase?.invoiceDate ?? row.transaction?.date ?? '')}
				</span>
			</td>
			<td class="px-3 py-2">{row.category}</td>
			<td class="px-3 py-2">{kindNames[row.targetKind]} : {row.targetName}</td>
			<td class="px-3 py-2 text-right"><Money cents={row.amountCents} /></td>
		{/snippet}
	</DataTable>
</Card>
