<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Figure from '#lib/components/worktime/Figure.svelte';
	import { actions } from '#lib/components/ui/styles';
	import { addDays, formatDate } from '#lib/domain/dates';
	import {
		absences,
		cellHours,
		doneOf,
		formatDuration,
		formatGap,
		plannedOf
	} from '#lib/domain/worktime';

	let { data } = $props();

	const weekday = (date: string) =>
		new Date(`${date}T12:00:00Z`).toLocaleDateString('fr-FR', {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			timeZone: 'UTC'
		});
	const isToday = $derived(data.linked && data.date === data.today);
	const future = $derived(data.linked && data.date > data.today);
	const weekPlanned = $derived(data.linked ? data.week.reduce((n, d) => n + plannedOf(d), 0) : 0);
	const weekDone = $derived(data.linked ? data.week.reduce((n, d) => n + doneOf(d), 0) : 0);
</script>

{#if !data.linked}
	<PageHeader title="Mes heures" />
	<Card>
		<p>
			Aucune fiche de temps n’est liée à votre compte : demandez à la direction de relier votre
			compte à votre fiche dans l’équipe.
		</p>
	</Card>
{:else}
	<PageHeader title={isToday ? 'Aujourd’hui' : 'Mes heures'} description={weekday(data.date)}>
		<Button href="/mes-heures?jour={addDays(data.date, -1)}" variant="secondary">← Veille</Button>
		{#if !isToday}
			<Button href="/mes-heures" variant="secondary">Aujourd’hui</Button>
		{/if}
		<Button href="/mes-heures?jour={addDays(data.date, 1)}" variant="secondary">Lendemain →</Button>
	</PageHeader>

	{#if data.report.missingDays}
		<div role="status" class="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
			<strong>{data.report.missingDays} journée(s) passée(s) sans heures saisies.</strong>
			<a href="/mes-heures/calendrier?vue=mois">Les compléter dans le mois</a>
		</div>
	{/if}

	<Card title={future ? 'Prévu ce jour-là' : 'Ma journée'}>
		<p class="text-lg">
			Prévu :
			<strong>
				{data.day.plannedMinutes
					? formatDuration(data.day.plannedMinutes)
					: 'jour sans travail prévu'}
			</strong>
		</p>
		{#if future}
			<p class="text-muted">
				Ce jour n’est pas encore passé : les heures se saisissent le jour même ou après.
			</p>
		{:else}
			<Form>
				<input type="hidden" name="date" value={data.date} />
				<div class="grid gap-3 sm:grid-cols-2">
					<Field
						label="Heures faites"
						name="hours"
						value={data.day.workedMinutes === null ? '' : cellHours(data.day.workedMinutes)}
						hint="Par exemple 7 ou 7h30"
					/>
					<Field
						label="Ou une absence"
						name="absence"
						options={Object.entries(absences).filter(([code]) => code)}
						value={data.day.absence}
					/>
				</div>
				<div class={actions}><Button>Enregistrer ma journée</Button></div>
			</Form>
		{/if}
	</Card>

	<div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
		<Figure
			label="Cette semaine"
			value={formatDuration(weekDone)}
			note="faites sur {formatDuration(weekPlanned)} prévues"
		/>
		<Figure
			label="Depuis le 1er janvier"
			value={formatDuration(data.report.doneMinutes)}
			note="faites sur {formatDuration(data.report.annualMinutes)} dues dans l’année"
		/>
		<Figure
			label="Reste à faire"
			value={formatDuration(Math.max(0, data.report.annualMinutes - data.report.doneMinutes))}
			note="d’ici au 31 décembre"
		/>
		<Figure
			label="Écart au prévu"
			value={formatGap(data.report.gapMinutes)}
			note="sur les jours saisis"
			alert={data.report.gapMinutes < 0}
		/>
	</div>

	<Card title="Cette semaine">
		<ul class="divide-line divide-y">
			{#each data.week as day (day.date)}
				<li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
					<a href="/mes-heures?jour={day.date}" class={day.date === data.date ? 'font-bold' : ''}>
						{weekday(day.date)}
					</a>
					<span class="text-muted">
						{#if day.absence}
							{absences[day.absence as keyof typeof absences]}
						{:else if day.workedMinutes !== null}
							{formatDuration(day.workedMinutes)} faites, {formatDuration(day.plannedMinutes)} prévues
						{:else if day.plannedMinutes}
							{formatDuration(day.plannedMinutes)} prévues{day.date < data.today
								? ', à saisir'
								: ''}
						{:else}
							pas de travail prévu
						{/if}
						· {formatDate(day.date)}
					</span>
				</li>
			{/each}
		</ul>
	</Card>

	<Card title="Rappel du soir">
		<p>
			{data.report.reminder
				? 'Chaque soir, un rappel vous invite à saisir votre journée. Il ne part pas les jours de congé ni les jours sans travail prévu.'
				: 'Le rappel du soir est désactivé.'}
		</p>
		<div><Button href="/mes-heures/rappel" variant="secondary">Régler le rappel</Button></div>
	</Card>
{/if}
