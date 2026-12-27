<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { canSee } from '#lib/domain/permissions';
	import { saleReference } from '#lib/domain/sales';
	import { page } from '$app/state';
	import Card from './ui/Card.svelte';
	import DataTable from './ui/DataTable.svelte';
	import Money from './ui/Money.svelte';

	interface Props {
		purchases: {
			id: number;
			number: string;
			invoiceDate: string;
			label: string;
			amountCents: number;
		}[];
		sales: (Parameters<typeof saleReference>[0] & {
			id: number;
			issueDate: string;
			subject: string;
			totalCents: number;
		})[];
	}
	let { purchases, sales }: Props = $props();
	const opens = (path: string) => canSee(page.data.user?.access, path);

	const rows = $derived(
		[
			...purchases.map((p) => ({
				href: opens('/depenses') ? `/depenses/${p.id}` : null,
				number: p.number,
				date: p.invoiceDate,
				kind: 'Dépense',
				label: p.label,
				cents: p.amountCents
			})),
			...sales.map((s) => ({
				href: opens('/ventes') ? `/ventes/${s.id}` : null,
				number: saleReference(s),
				date: s.issueDate,
				kind: 'Vente',
				label: s.subject,
				cents: s.totalCents
			}))
		].sort((a, b) => b.date.localeCompare(a.date))
	);
</script>

<Card title="Dépenses, devis et factures">
	<DataTable
		caption="Dépenses, devis et factures"
		columns={['Numéro', 'Date', 'Nature', 'Objet', 'Montant']}
		{rows}
		empty="Aucune dépense ni facture."
	>
		{#snippet cells(row)}
			<td>
				{#if row.href}<a href={row.href}>{row.number}</a>{:else}{row.number}{/if}
			</td>
			<td class="whitespace-nowrap">{formatDate(row.date)}</td>
			<td>{row.kind}</td>
			<td>{row.label}</td>
			<td class="text-right"><Money cents={row.cents} /></td>
		{/snippet}
	</DataTable>
</Card>
