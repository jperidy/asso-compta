<script lang="ts">
	import type { employeeView } from '#lib/server/worktime-view';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Calendar from '#lib/components/worktime/Calendar.svelte';
	import Figure from '#lib/components/worktime/Figure.svelte';
	import Quota from '#lib/components/worktime/Quota.svelte';
	import { formatDate } from '#lib/domain/dates';
	import { capitalize } from '#lib/domain/day-names';
	import {
		compensations,
		contractKinds,
		formatDays,
		formatDuration,
		formatGap,
		gapText,
		weekStart,
		type Compensation,
		type ContractKind
	} from '#lib/domain/worktime';

	let {
		data,
		form,
		own = false
	}: {
		data: Awaited<ReturnType<typeof employeeView>>;
		form: { message?: string; values?: Record<string, string> } | null | undefined;
		own?: boolean;
	} = $props();
	const report = $derived(data.report);
	const employee = $derived(report.employee);
	const base = $derived(own ? '/mes-heures/calendrier' : `/temps/${employee.id}`);
	const director = $derived(data.access.director && !own);
	const contract = $derived(employee.contracts[0]);
	const leaveNote = $derived.by(() => {
		const { leaveCarried: carried, leavePeriod: period, leaveTaken, leavePlanned } = report;
		const used = `${leaveTaken} pris, ${leavePlanned} prévus`;
		const until = `au ${formatDate(period.to)}`;
		if (!carried) {
			return `${used} sur ${report.leaveDays}, du ${formatDate(period.from)} ${until}`;
		}
		const base = `solde repris au ${formatDate(carried.date)} : ${formatDays(carried.days)}`;
		return carried.earned
			? `${used}, du ${formatDate(period.from)} ${until}. ${formatDays(carried.earned)} acquis, ${base}`
			: `${used} depuis, jusqu’${until}. ${capitalize(base)}`;
	});
	const leaveLeft = $derived(report.leaveDays - report.leaveTaken - report.leavePlanned);
</script>

<PageHeader
	back={data.access.board && !own ? [`/temps?annee=${data.year}`, 'Équipe'] : undefined}
	title="{employee.name}, {data.year}"
	description={contract
		? `${contractKinds[contract.kind as ContractKind]}, ${formatDuration(contract.weeklyMinutes)} par semaine${contract.modulated ? ', heures modulées sur l’année' : ''}`
		: 'Aucun contrat saisi.'}
>
	{#if data.access.board && !own}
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

<Calendar
	view={data.view}
	{base}
	year={data.year}
	month={data.month}
	from={data.from}
	today={data.today}
	person={{ id: employee.id, name: employee.name, days: data.days }}
	others={data.others}
	contracts={employee.contracts}
	annualMinutes={report.annualMinutes}
	overtimeMinutes={report.overtimeMinutes}
	yearDays={report.days}
	canEnter={data.canEnter}
	{director}
	message={form?.message}
	sent={form?.values}
>
	{#snippet warning(end)}
		{#if end.gap > 0}
			<div role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">
				<p>
					Avec les heures déjà faites et celles encore prévues, l’année dépasse le forfait de
					<strong>{formatDuration(end.gap)}</strong>.
					{#if director}
						<a href="{base}/ajuster?annee={data.year}">Ajuster le reste de l’année</a>.
					{:else}
						La direction peut ajuster le reste de l’année.
					{/if}
				</p>
			</div>
		{/if}
	{/snippet}

	{#snippet figures(end)}
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
			<Figure
				label="Atterrissage au 31 décembre"
				value={formatDuration(end.minutes)}
				note={gapText(end.gap)}
				alert={end.gap > 0}
			/>
			<Figure
				label="Reste à faire"
				value={formatDuration(Math.max(0, report.annualMinutes - end.done))}
				note="sur {formatDuration(report.annualMinutes)} dans l’année"
			/>
			<Figure
				label="Écart au prévu"
				value={formatGap(report.gapMinutes)}
				note="sur les jours saisis"
			/>
			<Figure
				label="Congés restants"
				value={formatDays(leaveLeft)}
				note={leaveNote}
				alert={leaveLeft < 0}
			/>
			<Figure
				label="Jours à saisir"
				value={String(report.missingDays)}
				note={report.missingDays ? 'Journées passées prévues et non saisies' : 'Tout est à jour'}
			/>
		</div>

		<Card title="Forfait annuel">
			<Quota done={end.done} expected={end.minutes} quota={report.annualMinutes} />
		</Card>
	{/snippet}
</Calendar>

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
						<a href="{base}?vue=semaine&du={weekStart(alert.date)}">{alert.text}</a>
					{:else}
						{alert.text}
					{/if}
				</li>
			{/each}
		</ul>
	</Card>
{/if}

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
