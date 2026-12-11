<script lang="ts">
	import { canWrite } from '#lib/domain/permissions';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';

	let { data } = $props();
	const loan = $derived(data.loan);
	const write = $derived(canWrite(data.user?.role));
	const base = $derived(`/emprunts/${loan.id}`);
</script>

<PageHeader back={['/emprunts', 'Emprunts']} title={loan.label}>
	{#if write}
		<Button href={carry(`${base}/echeances`)} variant="secondary">Gérer les échéances</Button>
		<Button href={carry(`${base}/modifier`)} variant="secondary">Modifier l’emprunt</Button>
	{/if}
</PageHeader>

<Card>
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		<div>
			<dt class="text-muted text-sm">Capital emprunté</dt>
			<dd><Money cents={loan.principalCents} /></dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Débloqué le</dt>
			<dd>{formatDate(loan.startDate)}</dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Capital restant dû au {formatDate(data.today)}</dt>
			<dd><Money cents={data.figures.remainingCents} /></dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Intérêts courus au {formatDate(data.today)}</dt>
			<dd><Money cents={data.figures.accruedCents} /></dd>
		</div>
	</dl>
	{#if loan.lender}<p>Prêteur : {loan.lender}</p>{/if}
	{#if loan.notes}<p class="whitespace-pre-line">{loan.notes}</p>{/if}
</Card>

<Card title="Tableau d’amortissement">
	<DataTable
		caption="Échéances de l’emprunt"
		columns={['Date', 'Capital', 'Intérêts', 'Total']}
		rows={loan.instalments}
		empty="Aucune échéance saisie."
	>
		{#snippet cells(item)}
			<td>{formatDate(item.dueDate)}</td>
			<td><Money cents={item.principalCents} /></td>
			<td><Money cents={item.interestCents} /></td>
			<td><Money cents={item.principalCents + item.interestCents} /></td>
		{/snippet}
	</DataTable>
</Card>
