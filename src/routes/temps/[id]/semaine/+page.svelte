<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { fullControl } from '#lib/components/ui/styles';
	import { addDays, formatDate } from '#lib/domain/dates';
	import {
		absences,
		formatDuration,
		formatGap,
		plannedOf,
		totals,
		weekNumber
	} from '#lib/domain/worktime';

	let { data, form } = $props();
	const base = $derived(`/temps/${data.employee.id}`);
	const week = $derived(totals(data.days));
	const name = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' });
	const written = (minutes: number | null) =>
		minutes === null ? '' : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
	const sent = (key: string, fallback: string) =>
		(form?.values as Record<string, string> | undefined)?.[key] ?? fallback;
</script>

<PageHeader
	back={[`${base}?annee=${data.from.slice(0, 4)}`, data.employee.name]}
	title="Semaine {weekNumber(data.from)}"
	description="Du {formatDate(data.from)} au {formatDate(
		addDays(data.from, 6)
	)}. Heures : 7, 7h30 ou 7,5."
/>

<nav aria-label="Autres semaines" class="grid grid-cols-2 gap-2 sm:flex">
	<Button href="{base}/semaine?du={addDays(data.from, -7)}" variant="secondary">
		← Précédente
	</Button>
	<Button href="{base}/semaine?du={addDays(data.from, 7)}" variant="secondary">Suivante →</Button>
</nav>

{#if form?.message}
	<p role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">{form.message}</p>
{/if}

<Card>
	<p>
		Prévu <strong>{formatDuration(week.plannedMinutes)}</strong>, fait
		<strong>{formatDuration(week.doneMinutes)}</strong>, écart sur les jours saisis
		<strong>{formatGap(week.gapMinutes)}</strong>.
	</p>
	{#each data.alerts as alert, index (index)}
		<p class={alert.level === 'error' ? 'text-red-800' : 'text-amber-800'}>{alert.text}</p>
	{/each}
</Card>

<Card>
	{#key data.from}
		<Form>
			<input type="hidden" name="from" value={data.from} />
			<ul class="divide-line divide-y">
				{#each data.days as day (day.date)}
					{@const label = `${name.format(new Date(day.date))} ${formatDate(day.date).slice(0, 5)}`}
					<li class="grid grid-cols-2 items-end gap-3 py-3 sm:grid-cols-[1fr_8rem_8rem_14rem]">
						<p class="col-span-2 font-semibold sm:col-span-1 sm:self-center">
							{label}
							{#if day.holiday}<span class="text-muted block text-sm font-normal">
									{day.holiday}
								</span>{/if}
						</p>
						<label class="flex flex-col gap-1">
							<span class="text-sm">Prévu<span class="sr-only"> le {label}</span></span>
							{#if data.director}
								<input
									name="planned-{day.date}"
									class={fullControl}
									value={sent(`planned-${day.date}`, written(day.plannedMinutes || null))}
								/>
							{:else}
								<output class="flex h-11 items-center">{formatDuration(plannedOf(day))}</output>
							{/if}
						</label>
						<label class="flex flex-col gap-1">
							<span class="text-sm">Fait<span class="sr-only"> le {label}</span></span>
							<input
								name="worked-{day.date}"
								class={fullControl}
								value={sent(`worked-${day.date}`, written(day.workedMinutes))}
							/>
						</label>
						<label class="col-span-2 flex flex-col gap-1 sm:col-span-1">
							<span class="text-sm">Absence<span class="sr-only"> le {label}</span></span>
							<select name="absence-{day.date}" class={fullControl}>
								{#each Object.entries(absences) as [value, text] (value)}
									<option {value} selected={sent(`absence-${day.date}`, day.absence) === value}>
										{text}
									</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
			<div><Button>Enregistrer la semaine</Button></div>
		</Form>
	{/key}
</Card>
