<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import YearSelect from '#lib/components/YearSelect.svelte';
	import Figure from '#lib/components/worktime/Figure.svelte';
	import Quota from '#lib/components/worktime/Quota.svelte';
	import { formatDays, formatDuration, formatGap } from '#lib/domain/worktime';

	let { data } = $props();
	const sum = (value: (row: (typeof data.rows)[number]) => number) =>
		data.rows.reduce((total, row) => total + value(row), 0);
	const quota = $derived(sum((row) => row.annualMinutes));
	const errors = $derived(sum((row) => row.errors));
	const late = $derived(data.rows.filter((row) => row.missingDays > 0));
	const over = $derived(data.rows.filter((row) => row.excessMinutes > 0).length);
	const currentYear = $derived(Number(data.today.slice(0, 4)));
	const years = $derived([currentYear + 1, currentYear, currentYear - 1, currentYear - 2]);
</script>

<PageHeader
	title="Temps de travail {data.year}"
	description="L’équipe : ce qui est prévu, ce qui est fait, ce qui reste dû."
>
	{#if data.access.director}
		<Button href="/temps/planifier?annee={data.year}">Planifier</Button>
		<Button href="/temps/personnes" variant="secondary">Fiches et contrats</Button>
	{/if}
</PageHeader>

<YearSelect name="annee" {years} selected={data.year} />

{#if !data.rows.length}
	<Card><p>Aucune personne dans l’équipe pour le moment.</p></Card>
{:else}
	{#if late.length}
		<div role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
			<p class="font-semibold">
				{late.length} personne(s) en retard pour saisir leurs heures
			</p>
			<ul class="mt-1">
				{#each late as row (row.id)}
					<li>
						<a href="/temps/{row.id}?vue=mois&mois={data.today.slice(0, 7)}">{row.name}</a> :
						{row.missingDays} journée(s) sans heures saisies
					</li>
				{/each}
			</ul>
		</div>
	{:else}
		<p class="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-emerald-900">
			Tout le monde est à jour de ses saisies.
		</p>
	{/if}

	<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		<Figure
			label="Heures faites"
			value={formatDuration(sum((row) => row.doneMinutes))}
			note="sur {formatDuration(quota)} dues dans l’année"
		/>
		<Figure
			label="Attendu au 31 décembre"
			value={formatDuration(sum((row) => row.expectedMinutes))}
			note={over ? `${over} personne(s) au-delà du forfait` : 'Personne au-delà du forfait'}
			alert={over > 0}
		/>
		<Figure
			label="Congés restants"
			value={formatDays(sum((row) => row.leaveDays - row.leaveTaken - row.leavePlanned))}
			note="{sum((row) => row.leaveTaken)} pris, {sum((row) => row.leavePlanned)} prévus"
		/>
		<Figure
			label="Heures supplémentaires déclarées"
			value={formatDuration(sum((row) => row.overtimeMinutes))}
			note={errors ? `${errors} dépassement(s) de la convention` : 'Aucun dépassement relevé'}
			alert={errors > 0}
		/>
	</div>

	<Card
		title="Par personne"
		description="Ouvrez le calendrier d’une personne pour voir ses journées, ses alertes et saisir ses heures."
	>
		<ul class="divide-line divide-y">
			{#each data.rows as row (row.id)}
				<li class="flex flex-col gap-1 py-3">
					<p class="flex flex-wrap items-baseline justify-between gap-2">
						<a href="/temps/{row.id}?annee={data.year}" class="font-semibold">{row.name}</a>
						<span class="flex items-baseline gap-3">
							{#if row.errors}
								<span class="text-sm text-red-800">{row.errors} dépassement(s)</span>
							{/if}
							<a href="/temps/{row.id}?annee={data.year}" class="text-sm font-medium">
								Voir le détail →<span class="sr-only"> de {row.name}</span>
							</a>
						</span>
					</p>
					<Quota done={row.doneMinutes} expected={row.expectedMinutes} quota={row.annualMinutes} />
				</li>
			{/each}
		</ul>
	</Card>

	<Card title="Détail">
		<DataTable
			caption="Indicateurs par personne"
			columns={['Personne', 'Écart au prévu', 'Jours non saisis', 'Congés restants', 'Alertes']}
			rows={data.rows}
		>
			{#snippet cells(row)}
				<td class="font-medium">{row.name}</td>
				<td>{formatGap(row.gapMinutes)}</td>
				<td>{row.missingDays}</td>
				<td>
					{formatDays(row.leaveDays - row.leaveTaken - row.leavePlanned)}{row.leaveCarried
						? ', solde repris compris'
						: ` sur ${row.leaveDays}`}
				</td>
				<td>{row.errors + row.warnings}</td>
			{/snippet}
		</DataTable>
	</Card>
{/if}
