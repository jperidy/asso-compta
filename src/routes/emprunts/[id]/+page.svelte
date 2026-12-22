<script lang="ts">
	import { access } from '#lib/components/access.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { addMonths, nextInstalment } from '#lib/domain/loans';
	import { toDecimalString } from '#lib/domain/money';

	let { data } = $props();
	const loan = $derived(data.loan);
	const write = $derived(access.write);
	const next = $derived(nextInstalment(loan.instalments, data.today));
	const base = $derived(`/emprunts/${loan.id}`);
</script>

<PageHeader back={['/emprunts', 'Emprunts']} title={loan.label}>
	{#if write}
		<Button href={carry(`${base}/deblocages`)} variant="secondary">Déblocages</Button>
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
			<dt class="text-muted text-sm">Contrat du</dt>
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
		{#if data.figures.toDrawCents > 0}
			<div>
				<dt class="text-muted text-sm">
					Reste à débloquer{loan.drawDeadline ? ` avant le ${formatDate(loan.drawDeadline)}` : ''}
				</dt>
				<dd><Money cents={data.figures.toDrawCents} /></dd>
			</div>
		{/if}
		{#if loan.durationMonths}
			<div>
				<dt class="text-muted text-sm">Taux et durée</dt>
				<dd>
					{toDecimalString(loan.rateHundredths).replace('.', ',')} % sur {loan.durationMonths} mois
				</dd>
			</div>
		{/if}
		{#if next}
			<div>
				<dt class="text-muted text-sm">Prochaine échéance</dt>
				<dd>
					{formatDate(next.dueDate)} : <Money cents={next.principalCents + next.interestCents} />
				</dd>
			</div>
			<div>
				<dt class="text-muted text-sm">Fin du prêt</dt>
				<dd>
					{formatDate(
						loan.durationMonths
							? addMonths(loan.firstDueDate, loan.durationMonths - 1)
							: loan.instalments.at(-1)!.dueDate
					)}
				</dd>
			</div>
		{/if}
	</dl>
	{#if data.figures.toDrawCents > 0 && loan.durationMonths}
		<p class="text-muted text-sm">
			Échéancier provisoire, calculé sur les sommes reçues : il est recalculé à chaque déblocage.
		</p>
	{/if}
	{#if loan.reference}<p>Numéro du prêt : {loan.reference}</p>{/if}
	{#if loan.contact || loan.lender}
		<p>
			Prêteur :
			{#if loan.contact}<a href="/contacts/{loan.contact.id}">
					{loan.contact.name}
				</a>{:else}{loan.lender}{/if}
		</p>
	{/if}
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
