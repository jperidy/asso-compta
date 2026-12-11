<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const write = $derived(data.user?.role !== 'VIEWER');
</script>

<PageHeader
	back={['/depenses', 'Dépenses']}
	title="Dépenses à compléter"
	description="Des pièces gardées de côté. Un brouillon ne compte pas dans les comptes tant qu’il n’est pas complété."
/>

<Card>
	<DataTable
		caption="Brouillons de dépenses"
		columns={['Objet', 'Fournisseur', 'Montant', 'Fichiers', 'Saisi le', 'Action']}
		rows={data.drafts}
		empty="Aucun brouillon."
	>
		{#snippet cells(draft)}
			<td class="font-medium">{draft.label}</td>
			<td>{draft.supplier}</td>
			<td>
				{#if draft.amountCents}<Money cents={draft.amountCents} />{/if}
			</td>
			<td>{draft.attachments.length}</td>
			<td>{formatDate(draft.createdAt.toISOString().slice(0, 10))}</td>
			<td>
				{#if write}
					<Button href="/depenses/nouvelle?brouillon={draft.id}" variant="secondary">
						Compléter<span class="sr-only"> : {draft.label}</span>
					</Button>
				{/if}
			</td>
		{/snippet}
	</DataTable>
</Card>
