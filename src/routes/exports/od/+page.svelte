<script lang="ts">
	import { isAdmin } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
</script>

<PageHeader
	title="Opérations diverses"
	back={['/exports', 'Comptabilité']}
	description="Les écritures saisies à la main : régularisations de fin d’année, affectation du résultat, corrections."
/>

{#if isAdmin(data.user)}
	<div><Button href="/exports/od/nouvelle">Saisir une écriture</Button></div>
{/if}

<Card>
	<DataTable
		caption="Écritures d’opérations diverses"
		columns={['Libellé', 'Date', 'Pièce', 'Montant', 'État']}
		rows={data.entries}
		empty="Aucune écriture saisie à la main."
		href={(entry) => `/exports/od/${entry.id}`}
	>
		{#snippet cells(entry)}
			<td><a href="/exports/od/{entry.id}">{entry.label}</a></td>
			<td>{formatDate(entry.date)}</td>
			<td>{entry.pieceRef}</td>
			<td class="text-right"><Money cents={entry.amountCents} /></td>
			<td>{entry.cancelled ? 'Annulée' : 'Comptabilisée'}</td>
		{/snippet}
	</DataTable>
</Card>
