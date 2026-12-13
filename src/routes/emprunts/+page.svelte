<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';
	import LoanOutlook from '#lib/components/LoanOutlook.svelte';

	let { data } = $props();

	const write = $derived(canWrite(data.user?.role));
</script>

<PageHeader
	title="Emprunts"
	description="Ce que l’association doit encore aux prêteurs, d’après les tableaux d’amortissement."
>
	{#if write}<Button href="/emprunts/nouveau">Ajouter un emprunt</Button>{/if}
</PageHeader>

{#if data.outlook}
	<LoanOutlook outlook={data.outlook} />
{/if}

<Card title="Chaque emprunt">
	<DataTable
		caption="Emprunts"
		columns={['Emprunt', 'Prêteur', 'Capital restant dû', 'Prochaine échéance']}
		rows={data.loans}
		empty="Aucun emprunt."
	>
		{#snippet cells(loan)}
			<td class="font-medium"><a href="/emprunts/{loan.id}">{loan.label}</a></td>
			<td>{loan.lender}</td>
			<td>
				<Money cents={loan.remainingCents} />
				{#if loan.toDrawCents > 0}
					<span class="text-muted block text-sm">
						reste à débloquer : <Money cents={loan.toDrawCents} />
					</span>
				{/if}
			</td>
			<td>
				{#if loan.next}
					{formatDate(loan.next.dueDate)} :
					<Money cents={loan.next.principalCents + loan.next.interestCents} />
				{:else}
					-
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
