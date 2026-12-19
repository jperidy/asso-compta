<script lang="ts">
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { addDays, formatDate } from '#lib/domain/dates';
	import {
		cellState,
		cellText,
		enterCell,
		formatDuration,
		gapText,
		landing,
		pickCell,
		publicHolidays,
		weekNumber,
		weekStart,
		type Contract,
		type Day
	} from '#lib/domain/worktime';
	import type { Snippet } from 'svelte';
	import MonthGrid from './MonthGrid.svelte';
	import WeekGrid from './WeekGrid.svelte';
	import DayCell from './DayCell.svelte';
	import { stateStyles, type CellView } from './cells';

	export type View = 'mois' | 'semaine';

	interface EnteredDay extends Day {
		enteredBy: string;
		enteredAt: Date | null;
	}

	type YearEnd = { minutes: number; gap: number; done: number };

	interface Person {
		id: number;
		name: string;
		days: EnteredDay[];
	}

	interface Props {
		view: View;
		base: string;
		year: number;
		month: string;
		/** Monday of the week shown */
		from: string;
		today: string;
		person: Person;
		/** The rest of the team, over the week shown */
		others: Person[];
		contracts: Contract[];
		annualMinutes: number;
		overtimeMinutes: number;
		/** Every day of the year, to tell where it will end */
		yearDays: Day[];
		canEnter: boolean;
		director: boolean;
		message?: string;
		sent?: Record<string, string>;
		/** Told above and below the calendar, with the end of year as it would be */
		warning?: Snippet<[YearEnd]>;
		figures?: Snippet<[YearEnd]>;
	}

	let {
		view,
		base,
		year,
		month,
		from,
		today,
		person,
		others,
		contracts,
		annualMinutes,
		overtimeMinutes,
		yearDays,
		canEnter,
		director,
		message,
		sent,
		warning,
		figures
	}: Props = $props();

	/** What has been typed and not saved yet, by field */
	let edits = $state<Record<string, string>>({});
	let submitting = false;
	/** After « Annuler », what a refused save had sent back is dropped too */
	let dropped = $state(false);
	const refused = (key: string) => (dropped ? undefined : sent?.[`cell-${key}`]);
	let leaving = $state(false);

	const days = $derived(
		new Map(
			[person, ...others].flatMap((one) =>
				one.days.map((day) => [`${one.id}-${day.date}`, day] as [string, EnteredDay])
			)
		)
	);
	const holidays = $derived(
		new Map<string, string>([year - 1, year, year + 1].flatMap((one) => [...publicHolidays(one)]))
	);
	const blank = (date: string): EnteredDay => ({
		date,
		plannedMinutes: 0,
		workedMinutes: null,
		absence: '',
		enteredBy: '',
		enteredAt: null
	});

	/** The day as it would be once saved; nothing when the field cannot be read */
	function typed(day: Day, key: string) {
		const value = edits[key] ?? refused(key);
		if (value === undefined || pickCell(cellText(day, today), value, null) === undefined)
			return day;
		try {
			return enterCell(day, value, { today, director });
		} catch {
			return undefined;
		}
	}

	function viewOf(id: number, date: string): CellView {
		const key = `${id}-${date}`;
		const day = days.get(key) ?? blank(date);
		const shown = cellText(day, today);
		const value = edits[key] ?? refused(key) ?? shown;
		const next = typed(day, key);
		return {
			key,
			date,
			shown,
			value,
			state: cellState(day, today),
			dirty: pickCell(shown, value, null) !== undefined,
			invalid: !next,
			editable: id === person.id ? canEnter : director,
			holiday: holidays.get(date) ?? '',
			trace:
				day.enteredBy && day.enteredAt
					? `Saisi par ${day.enteredBy} le ${day.enteredAt.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}.`
					: ''
		};
	}
	const own = (date: string) => viewOf(person.id, date);

	const changed = $derived(
		Object.entries(edits).filter(([key, value]) => {
			const day = days.get(key) ?? blank(key.slice(key.indexOf('-') + 1));
			return pickCell(cellText(day, today), value, null) !== undefined;
		}).length
	);

	const edited = $derived(yearDays.map((day) => typed(day, `${person.id}-${day.date}`) ?? day));
	const end = $derived(landing(edited, contracts, annualMinutes, overtimeMinutes));
	const done = $derived(
		edited.reduce(
			(total, day) =>
				total +
				(day.absence === 'SICK' && day.date <= today
					? day.plannedMinutes
					: (day.workedMinutes ?? 0)),
			0
		)
	);

	function totals(dates: string[]) {
		const result = { done: 0, missing: 0, planned: 0 };
		for (const date of dates) {
			const day = typed(days.get(`${person.id}-${date}`) ?? blank(date), `${person.id}-${date}`);
			if (!day) continue;
			const state = cellState(day, today);
			if (state === 'done') result.done += day.workedMinutes!;
			else if (state === 'todo') result.missing++;
			else if (state === 'planned') result.planned += day.plannedMinutes;
		}
		return result;
	}

	const change = (key: string, value: string) => {
		edits[key] = value;
		submitting = false;
		leaving = false;
	};

	afterNavigate(() => {
		edits = {};
		submitting = false;
		leaving = false;
	});
	beforeNavigate((navigation) => {
		// A first click elsewhere only warns: nothing typed is lost by surprise
		if (!changed || submitting || leaving || navigation.willUnload) return;
		navigation.cancel();
		leaving = true;
	});

	const link = (next: View, at: string) =>
		`${base}?vue=${next}&${next === 'mois' ? `mois=${at}` : `du=${at}`}`;
	const current = $derived(today.startsWith(`${year}-`));
	const shownMonth = $derived(view === 'mois' ? month : current ? today.slice(0, 7) : `${year}-01`);
	const shownWeek = $derived(view === 'semaine' ? from : weekStart(`${shownMonth}-01`));
	const tabs = $derived([
		['semaine', 'Semaine', link('semaine', shownWeek)],
		['mois', 'Mois', link('mois', shownMonth)]
	] as const);

	const monthName = new Intl.DateTimeFormat('fr-FR', {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	});
	const monthOnly = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });
	const monthOptions = $derived(
		Array.from({ length: 12 }, (_, index) => {
			const key = `${year}-${String(index + 1).padStart(2, '0')}`;
			return { key, title: `${monthOnly.format(new Date(`${key}-01`))} ${year}` };
		})
	);
	const nextMonth = (step: number) =>
		new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + step, 1))
			.toISOString()
			.slice(0, 7);
	const period = $derived(
		view === 'mois'
			? {
					title: monthName.format(new Date(`${month}-01`)),
					previous: link('mois', nextMonth(-1)),
					next: link('mois', nextMonth(1)),
					now: link('mois', today.slice(0, 7))
				}
			: {
					title: `Semaine ${weekNumber(from)}, du ${formatDate(from).slice(0, 5)} au ${formatDate(addDays(from, 6)).slice(0, 5)}`,
					previous: link('semaine', addDays(from, -7)),
					next: link('semaine', addDays(from, 7)),
					now: link('semaine', weekStart(today))
				}
	);
	const week = $derived(Array.from({ length: 7 }, (_, index) => addDays(from, index)));
	const editable = $derived(canEnter || (director && others.length > 0));
	const letter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' });
	const tab = 'inline-flex min-h-11 flex-1 items-center justify-center border px-4 font-medium';
</script>

<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
	<nav aria-label="Échelle du calendrier" class="flex">
		{#each tabs as [value, label, href] (value)}
			<a
				{href}
				aria-current={view === value ? 'page' : undefined}
				class="{tab} first:rounded-l-lg last:rounded-r-lg {view === value
					? 'border-primary bg-primary text-white'
					: 'border-slate-300 bg-white'}"
			>
				{label}
			</a>
		{/each}
	</nav>
	<nav aria-label="Période" class="flex flex-wrap items-center justify-between gap-2">
		<Button href={period.previous} variant="secondary" aria-label="Période précédente">←</Button>
		{#if view === 'mois'}
			<label class="min-w-0 flex-1 md:min-w-48">
				<span class="sr-only">Mois affiché</span>
				<select
					class="border-line h-11 w-full rounded-lg border bg-white px-2 text-center font-bold capitalize"
					value={month}
					onchange={(event) => goto(link('mois', event.currentTarget.value))}
				>
					{#each monthOptions as option (option.key)}
						<option value={option.key}>{option.title}</option>
					{/each}
				</select>
			</label>
		{:else}
			<strong class="inline-block min-w-0 flex-1 text-center first-letter:uppercase md:min-w-48">
				{period.title}
			</strong>
		{/if}
		<Button href={period.next} variant="secondary" aria-label="Période suivante">→</Button>
		<Button href={period.now} variant="secondary">Aujourd’hui</Button>
	</nav>
</div>

{@render warning?.({ ...end, done })}

{#if editable}
	<details class="text-sm">
		<summary class="flex min-h-11 cursor-pointer items-center font-medium">Comment saisir</summary>
		<p class="text-muted">
			Dans une case : des heures (7, 7h30) ou une lettre, C congé, M maladie, F férié ou repos, A
			autre absence. Une case vidée redevient à saisir. Rien n’est compté avant « Enregistrer ».
		</p>
	</details>
{/if}
<ul aria-label="Légende" class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
	{#each [['done', 'Réalisé'], ['todo', 'Passé, à saisir'], ['planned', 'Prévisionnel'], ['leave', 'Congé'], ['sick', 'Maladie'], ['other', 'Autre absence, repos']] as const as [state, label] (state)}
		<li class="flex items-center gap-2">
			<span class="size-4 rounded border {stateStyles[state]}" aria-hidden="true"></span>{label}
		</li>
	{/each}
</ul>

{#if message}
	<p role="alert" class="rounded-xl border border-red-300 bg-red-50 p-4">{message}</p>
{/if}

<div
	onsubmit={() => {
		submitting = true;
		dropped = false;
	}}
>
	<Form>
		<!-- Pressing Enter in a field saves, rather than cancels -->
		<button type="submit" class="sr-only" tabindex="-1" aria-hidden="true">Enregistrer</button>
		{#if view === 'mois'}
			<MonthGrid {month} {today} cell={own} summary={totals} onchange={change} />
		{:else}
			<WeekGrid
				dates={week}
				{today}
				cell={own}
				planned={(date) => days.get(`${person.id}-${date}`)?.plannedMinutes ?? 0}
				onchange={change}
			/>
			{#if others.length}
				<Card
					title="Le reste de l’équipe, même semaine"
					description={director
						? 'Vous pouvez saisir ici pour chacun.'
						: 'En lecture : seule la direction saisit pour les autres.'}
				>
					<ul class="divide-line divide-y">
						{#each others as one (one.id)}
							<li class="py-2">
								<a
									href="/temps/{one.id}?vue=semaine&du={from}"
									class="inline-flex min-h-11 items-center font-semibold"
								>
									{one.name}
								</a>
								<div class="grid grid-cols-7 gap-1">
									{#each week as date (date)}
										<div class="min-w-0">
											<span class="text-muted block text-center text-xs" aria-hidden="true">
												{letter.format(new Date(date)).slice(0, 1).toUpperCase()}
												{formatDate(date).slice(0, 2)}
											</span>
											<DayCell
												cell={viewOf(one.id, date)}
												who={one.name}
												onchange={change}
												class="h-11 text-sm"
											/>
										</div>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</Card>
			{/if}
		{/if}
		{#if editable}
			<div
				class="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 rounded-t-xl border border-slate-300 bg-white p-2 shadow-lg md:p-3 md:flex-row md:items-center md:justify-between"
			>
				<div aria-live="polite">
					{#if canEnter}
						<p class="font-semibold">
							Atterrissage au 31 décembre {year} : {formatDuration(end.minutes)},
							<span class={end.gap > 0 ? 'text-red-800' : end.gap < 0 ? 'text-amber-900' : ''}>
								{gapText(end.gap)}
							</span>
						</p>
					{/if}
					<p class="text-muted text-sm empty:hidden">
						{#if leaving}
							<strong class="text-red-800">
								Saisie non enregistrée : enregistrez, ou cliquez de nouveau pour l’abandonner.
							</strong>
						{:else if changed}
							{changed} case(s) modifiée(s), non enregistrée(s).
						{/if}
					</p>
				</div>
				<div class="grid grid-cols-[1fr_2fr] gap-2 md:flex">
					<Button
						type="button"
						variant="secondary"
						onclick={() => {
							edits = {};
							dropped = true;
						}}
					>
						Annuler
					</Button>
					<Button>Enregistrer</Button>
				</div>
			</div>
		{/if}
	</Form>
</div>

{@render figures?.({ ...end, done })}
