<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { canSee } from '#lib/domain/permissions';
	import { here } from '#lib/components/origin';
	import { withOrigin } from '#lib/domain/navigation';
	import { invoiceMethods } from '#lib/domain/labels';

	let { data } = $props();
	const summary = $derived(data.summary);
</script>

<PageHeader
	title="Caisse du jour"
	description="Les ventes du jour par moyen de paiement, à comparer aux espèces comptées le soir."
>
	<Button href={withOrigin('/caisse/comptage', here())} variant="secondary">
		Compter la caisse
	</Button>
	{#if access.write && !canSee(data.user?.access, '/ventes')}
		<Button href="/comptoir/produits" variant="secondary">Produits de la caisse</Button>
	{/if}
</PageHeader>

<Card title="Total de la journée">
	<FilterForm>
		<Field label="Jour" name="date" type="date" value={data.date} />
	</FilterForm>
	<p>
		{summary.count} vente{summary.count > 1 ? 's' : ''} pour
		<strong><Money cents={summary.totalCents} /></strong>
	</p>
	<DataTable
		caption="Totaux par moyen de paiement"
		columns={['Moyen de paiement', 'Montant']}
		rows={summary.byMethod}
		empty="Aucune vente ce jour."
	>
		{#snippet cells(row)}
			<td>{invoiceMethods[row.method as keyof typeof invoiceMethods] ?? row.method}</td>
			<td class="text-right"><Money cents={row.cents} /></td>
		{/snippet}
	</DataTable>
	<p>
		Espèces attendues en caisse pour ces ventes : <strong>
			<Money cents={summary.cashCents} />
		</strong>
	</p>
</Card>

<Card title="Tickets du jour">
	<DataTable
		caption="Tickets"
		columns={['Numéro', 'Client', 'Total', 'État']}
		rows={summary.tickets}
		empty="Aucun ticket."
	>
		{#snippet cells(ticket)}
			<td><a href="/ventes/{ticket.id}">{ticket.number}</a></td>
			<td>{ticket.contact.name}</td>
			<td class="text-right"><Money cents={ticket.totalCents} /></td>
			<td>{ticket.status === 'CANCELLED' ? 'Annulé' : 'Réglé'}</td>
		{/snippet}
	</DataTable>
</Card>
