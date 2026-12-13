<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import YearSelect from '#lib/components/YearSelect.svelte';
	import Figure from '#lib/components/worktime/Figure.svelte';
	import HoursTable from '#lib/components/worktime/HoursTable.svelte';
	import Quota from '#lib/components/worktime/Quota.svelte';
	import { formatDate } from '#lib/domain/dates';
	import {
		compensations,
		contractKinds,
		formatDuration,
		formatGap,
		groupBy,
		weekNumber,
		weekStart,
		type Compensation,
		type ContractKind
	} from '#lib/domain/worktime';

	let { data } = $props();
	const report = $derived(data.report);
	const employee = $derived(report.employee);
	const base = $derived(`/temps/${employee.id}`);
	const director = $derived(data.access.director);
	const contract = $derived(employee.contracts[0]);
	const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });
	const months = $derived(groupBy(report.days, (day) => day.date.slice(0, 7)));
	const weeks = $derived(
		groupBy(report.days, (day) => weekStart(day.date)).map((week) => ({
			...week,
			from: week.days[0]!.date
		}))
	);
	const leaveLeft = $derived(report.leaveDays - report.leaveTaken - report.leavePlanned);
	const currentYear = $derived(Number(data.today.slice(0, 4)));
	const years = $derived([currentYear + 1, currentYear, currentYear - 1, currentYear - 2]);
</script>

<PageHeader
	back={data.access.board ? [`/temps?annee=${data.year}`, 'Équipe'] : undefined}
	title="{employee.name}, {data.year}"
	description={contract
		? `${contractKinds[contract.kind as ContractKind]}, ${formatDuration(contract.weeklyMinutes)} par semaine${contract.modulated ? ', heures modulées sur l’année' : ''}`
		: 'Aucun contrat saisi.'}
>
	{#if data.canEnter}
		<Button href="{base}/semaine">
			{data.access.employeeId === employee.id ? 'Saisir mes heures' : 'Saisir les heures'}
		</Button>
	{/if}
	{#if data.access.board}
		<Button href="{base}/heures-sup?annee={data.year}" variant="secondary">
			Heures supplémentaires
		</Button>
	{/if}
	{#if director}
		<Button href="{base}/ajuster?annee={data.year}" variant="secondary">Ajuster le reste</Button>
		<Button href="{base}/contrat" variant="secondary">Contrats</Button>
		<Button href="{base}/modifier" variant="secondary">Modifier la fiche</Button>
	{/if}
</PageHeader>

<YearSelect name="annee" {years} selected={data.year} />

{#if report.excessMinutes > 0}
	<div role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">
		<p>
			Avec les heures déjà faites et celles encore prévues, l’année dépasse le forfait de
			<strong>{formatDuration(report.excessMinutes)}</strong>.
			{#if director}
				<a href="{base}/ajuster?annee={data.year}">Ajuster le reste de l’année</a>.
			{:else}
				La direction peut ajuster le reste de l’année.
			{/if}
		</p>
	</div>
{/if}

<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
	<Figure
		label="Reste à faire"
		value={formatDuration(Math.max(0, report.annualMinutes - report.doneMinutes))}
		note="sur {formatDuration(report.annualMinutes)} dans l’année"
	/>
	<Figure label="Écart au prévu" value={formatGap(report.gapMinutes)} note="sur les jours saisis" />
	<Figure
		label="Congés restants"
		value="{leaveLeft} jours"
		note="{report.leaveTaken} pris, {report.leavePlanned} prévus sur {report.leaveDays}, du {formatDate(
			report.leavePeriod.from
		)} au {formatDate(report.leavePeriod.to)}"
		alert={leaveLeft < 0}
	/>
	<Figure
		label="Jours à saisir"
		value={String(report.missingDays)}
		note={report.missingDays ? 'Journées passées prévues et non saisies' : 'Tout est à jour'}
	/>
</div>

<Card title="Forfait annuel">
	<Quota done={report.doneMinutes} expected={report.expectedMinutes} quota={report.annualMinutes} />
</Card>

{#if report.alerts.length}
	<Card
		title="Points à vérifier"
		description="Contrôles de la convention du sport. Le repos de 11 h entre deux journées et l’amplitude ne sont pas contrôlés : les horaires de début et de fin ne sont pas saisis."
	>
		<ul class="flex flex-col gap-1">
			{#each report.alerts as alert, index (index)}
				<li>
					<strong class={alert.level === 'error' ? 'text-red-800' : 'text-amber-800'}>
						{alert.level === 'error' ? 'Dépassement' : 'Attention'} :
					</strong>
					{#if data.canEnter}
						<a href="{base}/semaine?du={weekStart(alert.date)}">{alert.text}</a>
					{:else}
						{alert.text}
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}

<Card title="Mois par mois">
	<HoursTable
		caption="Heures par mois"
		heading="Mois"
		rows={months.map((row) => ({ ...row, label: month.format(new Date(`${row.key}-01`)) }))}
	/>
</Card>

<Card title="Semaine par semaine">
	<details>
		<summary class="cursor-pointer font-medium">Voir les {weeks.length} semaines</summary>
		<HoursTable
			caption="Heures par semaine"
			heading="Semaine du"
			rows={weeks.map((row) => ({
				...row,
				label: `${formatDate(row.from).slice(0, 5)} (${weekNumber(row.from)})`,
				href: data.canEnter ? `${base}/semaine?du=${row.key}` : undefined
			}))}
		/>
	</details>
</Card>

{#if report.overtime.length}
	<Card title="Heures supplémentaires déclarées">
		<ul class="divide-line divide-y">
			{#each report.overtime as item (item.id)}
				<li class="py-2">
					{formatDate(item.date)} : <strong>{formatDuration(item.minutes)}</strong>,
					{compensations[item.compensation as Compensation].toLowerCase()}
					{#if item.reason}<span class="text-muted block text-sm">{item.reason}</span>{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}
