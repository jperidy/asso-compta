<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import Money from '#lib/components/ui/Money.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { carry, here, origin } from '#lib/components/origin';
	import { formatDate } from '#lib/domain/dates';
	import { grantEnd } from '#lib/domain/grants';
	import { isEnabled } from '#lib/domain/modules';
	import { originLabel, withOrigin } from '#lib/domain/navigation';

	let { data } = $props();
	const grant = $derived(data.grant);
	const base = $derived(`/exports/subventions/${grant.id}`);
	const receivedCents = $derived(grant.receipts.reduce((sum, row) => sum + row.amountCents, 0));
	const releasedCents = $derived(
		grant.releasedBeforeCents + grant.releases.reduce((sum, row) => sum + row.amountCents, 0)
	);
</script>

<PageHeader
	back={origin()
		? [origin()!, originLabel(origin()!)]
		: ['/exports/subventions', 'Subventions d’investissement']}
	title={grant.label}
>
	<Button href={carry(`${base}/modifier`)} variant="secondary">Modifier la subvention</Button>
</PageHeader>

{#if data.warnings.length}
	<Card title="À compléter">
		<ul class="list-disc pl-5">
			{#each data.warnings as warning (warning)}<li>{warning}</li>{/each}
		</ul>
	</Card>
{/if}

<Card>
	<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
		<div>
			<dt class="text-muted text-sm">Montant accordé</dt>
			<dd class="text-2xl font-semibold"><Money cents={grant.amountCents} /></dd>
		</div>
		<div>
			<dt class="text-muted text-sm">Déjà repris en produit</dt>
			<dd><Money cents={releasedCents} /></dd>
		</div>
		{#if grant.agreement}
			<div>
				<dt class="text-muted text-sm">Convention ou décision</dt>
				<dd>
					{#if isEnabled('/conventions', data.disabledModules)}
						<a href={withOrigin(`/conventions/${grant.agreement.id}`, here())}>
							{grant.agreement.title}
						</a>
					{:else}{grant.agreement.title}{/if}
				</dd>
			</div>
		{/if}
		{#if grant.startDate && grant.years}
			<div>
				<dt class="text-muted text-sm">
					{grant.assets.length ? 'Reprise du matériel sans amortissement' : 'Reprise'}
				</dt>
				<dd>
					du {formatDate(grant.startDate)} au {formatDate(grantEnd(grant))} ({grant.years}
					{grant.years > 1 ? 'ans' : 'an'})
				</dd>
			</div>
		{/if}
		{#if grant.releasedUntil}
			<div>
				<dt class="text-muted text-sm">Repris avant ce logiciel</dt>
				<dd>
					<Money cents={grant.releasedBeforeCents} /> jusqu’au {formatDate(grant.releasedUntil)}
				</dd>
			</div>
		{/if}
	</dl>
	{#if grant.notes}<p class="whitespace-pre-line">{grant.notes}</p>{/if}
</Card>

<Card
	title="Versements reçus"
	description="Les écritures qui enregistrent cette aide au compte 131. Le rattachement n’en crée aucune."
>
	{#if grant.receipts.length}
		<ul class="divide-line divide-y">
			{#each grant.receipts as row (row.id)}
				<li class="py-2">
					{#if row.transactionId}
						<a href="/banque/operations/{row.transactionId}">
							{formatDate(row.date)} - {row.label}
						</a>
					{:else}{formatDate(row.date)} - {row.label}{/if}
					- <Money cents={row.amountCents} />
				</li>
			{/each}
		</ul>
		{#if receivedCents !== grant.amountCents}
			<p>
				Reçu : <Money cents={receivedCents} /> sur <Money cents={grant.amountCents} /> accordés.
			</p>
		{/if}
	{:else}
		<p class="text-muted">Aucun versement rattaché.</p>
	{/if}
	<div>
		<Button href={carry(`${base}/versements`)} variant="secondary">
			{grant.receipts.length ? 'Changer les versements' : 'Rattacher un versement'}
		</Button>
	</div>
</Card>

<Card
	title="Matériel financé"
	description="Chaque part est reprise au rythme de l’amortissement du bien qu’elle a payé."
>
	<DataTable
		caption="Matériel financé"
		columns={['Bien', 'Acquis le', 'Durée', 'Valeur', 'Payé par la subvention']}
		rows={grant.assets}
		empty="Aucun matériel rattaché."
	>
		{#snippet cells(row)}
			<td><a href="/inventaire/valeurs/{row.asset.id}">{row.asset.label}</a></td>
			<td>{row.asset.date ? formatDate(row.asset.date) : '-'}</td>
			<td>{row.asset.years ? `${row.asset.years} ans` : '-'}</td>
			<td class="text-right"><Money cents={row.asset.amountCents} /></td>
			<td class="text-right"><Money cents={row.amountCents} /></td>
		{/snippet}
	</DataTable>
	<div>
		<Button href={carry(`${base}/materiel`)} variant="secondary">
			{grant.assets.length ? 'Changer le matériel' : 'Rattacher le matériel'}
		</Button>
	</div>
</Card>

{#if grant.releases.length}
	<Card title="Reprises comptabilisées">
		<ul>
			{#each grant.releases as row (row.fiscalYearId)}
				<li>{row.fiscalYear.label} : <Money cents={row.amountCents} /></li>
			{/each}
		</ul>
	</Card>
{/if}
