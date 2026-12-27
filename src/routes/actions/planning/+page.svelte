<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { page } from '$app/state';
	import DayMarks from '#lib/components/actions/DayMarks.svelte';
	import KindLegend from '#lib/components/actions/KindLegend.svelte';
	import KindMark from '#lib/components/actions/KindMark.svelte';
	import { kindMarks } from '#lib/components/actions/marks';
	import Person from '#lib/components/actions/Person.svelte';
	import WeekNav from '#lib/components/actions/WeekNav.svelte';
	import { draggable, type Dragged } from '#lib/components/actions/drag';
	import { task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { chip, chipOff, chipOn } from '#lib/components/ui/styles';
	import { addDays } from '#lib/domain/dates';
	import { canSee } from '#lib/domain/permissions';
	import { formatEffort } from '#lib/domain/actions';
	import { longDay, shortDay, weekdayDay } from '#lib/domain/day-names';

	let { data } = $props();
	const picked = $derived(data.picked);

	/** The same week with something else shown */
	const link = (changes: Record<string, string>) => {
		const query = new SvelteURLSearchParams();
		for (const name of ['semaine', 'liste', 'placer', 'tous']) {
			const value = changes[name] ?? page.url.searchParams.get(name);
			if (value) query.set(name, value);
		}
		const text = query.toString();
		return `/actions/planning${text ? `?${text}` : ''}`;
	};
	const weekPath = $derived(link({ semaine: '' }));
	/** A button of the grid, which comes back to the same week without JavaScript too */
	const post = (name: string) => `?/${name}&${link({}).split('?')[1] ?? ''}`;

	let dropped = $state({ action: '', slot: '', cell: '' });
	let sender: HTMLElement | undefined = $state();

	/** Dropped faster than the server answers: each waits for the one before */
	const waiting: [Dragged, { cell: string } | 'tray'][] = [];
	/** After a drop the eyes stay on the day, after a button the keyboard goes back to the list */
	let byHand = false;

	function drop(dragged: Dragged, target: { cell: string } | 'tray') {
		waiting.push([dragged, target]);
		if (waiting.length === 1) send();
	}

	async function send() {
		const form = sender?.querySelector('form');
		if (!form || !waiting[0]) return;
		if (form.getAttribute('aria-busy') === 'true') {
			setTimeout(send, 50);
			return;
		}
		const [{ id, from }, target] = waiting[0];
		dropped = { action: id, slot: `${id}|${from}`, cell: target === 'tray' ? '' : target.cell };
		byHand = true;
		await tick();
		const name = target === 'tray' ? 'remove' : from ? 'move' : 'place';
		form.requestSubmit(form.querySelector<HTMLButtonElement>(`[data-do=${name}]`));
		await tick();
		waiting.shift();
		if (waiting.length) setTimeout(send, 50);
	}

	let heading: HTMLElement | undefined = $state();
	$effect(() => {
		// The button used is gone with the work it placed: the keyboard goes on from the list
		if (page.form?.done && !byHand && document.activeElement === document.body) heading?.focus();
	});

	const grab =
		'[-webkit-touch-callout:none] cursor-grab touch-manipulation select-none data-lifted:opacity-40';
	const target =
		'data-can:outline-primary data-over:bg-primary-soft data-can:outline-2 data-can:-outline-offset-2 data-can:outline-dashed data-over:outline-solid';
	const remove =
		'grid size-7 shrink-0 cursor-pointer place-items-center rounded font-bold hover:bg-black/10';

	type Day = (typeof data.people)[number]['days'][number];
	const canPick = (memberId: number, day: Day) =>
		picked !== null && day.open && (!picked.responsible || picked.responsible.id === memberId);
	const holidayOf = (date: string) => data.dates.find((one) => one.date === date)!;
</script>

<PageHeader
	title="Agenda et temps"
	description="Le temps libre d’un salarié est celui prévu ce jour-là à son planning, moins ce qui est déjà placé ou réservé. Les bénévoles n’ont pas de contrat : leur charge s’affiche sans limite."
>
	<Button href={task('/actions/nouvelle')}>Nouvelle action</Button>
	{#if data.mayReserve}
		<Button href="/actions/planning/reserver" variant="secondary">Réserver du temps</Button>
	{/if}
</PageHeader>

{#if !data.director}
	<p class="text-muted">Vous voyez ici vos propres journées.</p>
{/if}
{#if page.form?.message}
	<p role="alert" class="font-medium text-red-800">{page.form.message}</p>
{/if}

<div bind:this={sender} hidden>
	<Form guarded={false}>
		<input type="hidden" name="action" value={dropped.action} />
		<input type="hidden" name="slot" value={dropped.slot} />
		<input type="hidden" name="cell" value={dropped.cell} />
		{#each ['place', 'move', 'remove'] as name (name)}
			<button data-do={name} formaction={post(name)}>{name}</button>
		{/each}
	</Form>
</div>

<Form guarded={false} class="block">
	{#if picked}<input type="hidden" name="action" value={picked.id} />{/if}
	<div
		class="grid items-start gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]"
		onclickcapture={() => (byHand = false)}
		role="presentation"
		{@attach draggable(drop)}
	>
		<section
			data-tray
			aria-labelledby="tray-title"
			class="border-line shadow-card flex flex-col gap-3 rounded-2xl border bg-white p-4 xl:sticky xl:top-32 xl:max-h-[calc(100vh-9rem)] xl:overflow-y-auto {target}"
		>
			<h2 id="tray-title" tabindex="-1" bind:this={heading}>
				{picked ? `Choisissez un jour pour « ${picked.title} »` : 'À placer'}
			</h2>
			<p class={['text-muted text-sm', picked && 'max-xl:hidden']}>
				Glissez une action sur un jour, ou choisissez « Placer ». Au doigt, appuyez un instant avant
				de glisser. Déposez ici un travail placé pour le retirer.
			</p>
			<nav
				aria-label="Actions à placer"
				class={['flex flex-wrap gap-2', picked && 'max-xl:hidden']}
			>
				{#each data.counts as one (one.key)}
					<a
						href={link({ liste: one.key, placer: '' })}
						class="{chip} {one.key === data.tray ? chipOn : chipOff}"
						aria-current={one.key === data.tray ? 'true' : undefined}
						data-sveltekit-reset="false"
					>
						{one.label}
						{one.count}
					</a>
				{/each}
			</nav>
			<p class={['text-muted text-sm', picked && 'max-xl:hidden']}>{data.about}</p>
			<ul class="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
				{#each data.waiting as action (action.id)}
					<li
						data-drag="{action.id}||{action.responsible?.id ?? ''}"
						class={[
							'border-line flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2',
							grab,
							picked?.id === action.id && 'outline-primary outline-2',
							// On a phone, the days to choose from come right below
							picked && picked.id !== action.id && 'max-xl:hidden'
						]}
					>
						<Person person={action.responsible} bare />
						<div class="min-w-0 flex-1 basis-32">
							<a href={task(`/actions/fiche/${action.id}`)} class="font-medium" draggable="false">
								{action.title}
							</a>
							<p class="text-muted text-sm">
								Reste {formatEffort(action.minutesLeft)}, {action.dueDate
									? `pour le ${shortDay(action.dueDate)}`
									: 'sans date'}
								{#if action.late}<strong class="text-red-800">(en retard)</strong>{/if}
							</p>
							{#if action.proposed && !action.responsible}
								<p class="text-sm">Proposition : {action.proposed.name}</p>
							{/if}
						</div>
						<Button
							href={link({ placer: picked?.id === action.id ? '' : String(action.id) })}
							variant="secondary"
							aria-label="{picked?.id === action.id ? 'Ne plus placer' : 'Placer'} : {action.title}"
						>
							{picked?.id === action.id ? 'Annuler' : 'Placer'}
						</Button>
					</li>
				{:else}
					<li class="text-muted">Aucune action ici.</li>
				{/each}
			</ul>
		</section>

		<div class="flex min-w-0 flex-col gap-6">
			<WeekNav week={data.week} today={data.today} path={weekPath} />
			<KindLegend />
			<div class="hidden gap-1 md:grid md:grid-cols-7">
				{#each data.dates as day (day.date)}
					<div class={['px-2', day.date === data.today && 'text-primary']}>
						<strong>{weekdayDay(day.date)}</strong>
						<DayMarks holiday={day.holiday} school={day.school} />
					</div>
				{/each}
			</div>
			{#if picked && !data.people.some( (person) => person.days.some( (day) => canPick(person.id, day) ) )}
				<p class="font-medium">
					Aucun jour possible cette semaine. <a href={link({ semaine: addDays(data.week, 7) })}>
						Voir la semaine suivante
					</a>
				</p>
			{/if}
			{#each data.people as person (person.id)}
				<section
					class={[
						'flex flex-col gap-2',
						picked && !person.days.some((day) => canPick(person.id, day)) && 'max-md:hidden'
					]}
					aria-labelledby="person-{person.id}"
				>
					<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
						<h3 id="person-{person.id}" class="font-semibold"><Person {person} /></h3>
						<p class="text-muted text-sm">
							{person.limited
								? `${formatEffort(person.planned)} prévues au planning, `
								: 'Pas de contrat, '}{formatEffort(person.placed)} placées
						</p>
						{#if person.load && (person.load.left || person.load.free)}
							{@const { left, free } = person.load}
							<p class={['text-sm', left > free && 'font-semibold text-red-800']}>
								D’ici le {shortDay(data.dates.at(-1)!.date)} : {formatEffort(left)} à placer, {formatEffort(
									free
								)}
								libres{left > free ? `. Il manque ${formatEffort(left - free)}` : ''}
							</p>
						{/if}
					</div>
					<ol class="grid gap-1 md:grid-cols-7">
						{#each person.days as day (day.date)}
							{@const marks = holidayOf(day.date)}
							{@const over = day.room === null ? 0 : day.placed - day.room}
							<li
								data-cell="{person.id}|{day.date}"
								data-open={day.open}
								class={[
									'border-line flex min-w-0 flex-col gap-1 rounded-lg border p-2 text-sm md:min-h-24',
									day.planned === 0 ? 'bg-slate-100' : 'bg-white',
									day.date === data.today && 'border-primary',
									picked && !canPick(person.id, day) && 'max-md:hidden',
									target
								]}
							>
								<div class="flex flex-wrap items-baseline gap-x-2 md:sr-only">
									<strong>{longDay(day.date)}</strong>
									<DayMarks holiday={marks.holiday} school={marks.school} />
								</div>
								{#if day.planned === 0}
									<p class="text-muted">
										{day.absent ? 'Absence' : marks.holiday ? 'Férié, non travaillé' : 'Repos'}
									</p>
									{#if day.coming && day.slots.length}
										<p class="font-semibold text-red-800">À replacer</p>
									{/if}
								{:else if day.planned !== null && !day.coming}
									<p class="text-muted">{formatEffort(day.planned)} prévues</p>
								{:else if day.planned !== null}
									<p>
										<strong>{over >= 0 ? 'Complet' : `${formatEffort(-over)} libres`}</strong>
										<span class="text-muted">
											sur {formatEffort(day.planned)}{marks.holiday ? ', férié travaillé' : ''}
										</span>
									</p>
									<div class="h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
										<div
											class={['h-full', over > 0 ? 'bg-red-600' : 'bg-primary']}
											style="width: {Math.min(100, day.room ? (day.placed / day.room) * 100 : 0)}%"
										></div>
									</div>
									{#if over > 0}
										<p class="font-semibold text-red-800">{formatEffort(over)} de trop</p>
									{/if}
								{/if}
								{#each day.blocks as block (block.id)}
									<div class="flex items-start gap-1 rounded bg-slate-200 p-1">
										<span class="min-w-0 flex-1 break-words hyphens-auto">
											{formatEffort(block.minutes)} · {block.label}
										</span>
										{#if day.coming}
											<button
												formaction={post('free')}
												name="block"
												value={block.id}
												class={remove}
												aria-label="Retirer {block.label} du {longDay(day.date)}, {person.name}"
											>
												×
											</button>
										{/if}
									</div>
								{/each}
								{#each day.slots as slot (slot.id)}
									<div
										data-drag={slot.movable ? `${slot.id}|${day.date}|${person.id}` : undefined}
										class={[
											'flex items-start gap-1 rounded p-1',
											kindMarks[slot.nature].colour,
											slot.movable && grab
										]}
									>
										<a
											href={task(`/actions/fiche/${slot.id}`)}
											draggable="false"
											class="min-w-0 flex-1 break-words hyphens-auto no-underline hover:underline"
										>
											<KindMark kind={slot.nature} />
											<strong>{formatEffort(slot.minutes)}</strong>
											{slot.title}
										</a>
										{#if slot.movable && day.coming}
											<button
												formaction={post('remove')}
												name="slot"
												value="{slot.id}|{day.date}"
												class={remove}
												aria-label="Retirer {slot.title} du {longDay(day.date)}"
											>
												×
											</button>
										{/if}
									</div>
								{/each}
								{#each day.returning as one (one.id)}
									<p
										class="rounded border border-dashed border-slate-400 p-1 break-words hyphens-auto"
									>
										<span aria-hidden="true">↻</span>
										{formatEffort(one.minutes)}
										{one.title}, à venir
									</p>
								{/each}
								{#each day.due as due (due.id)}
									<p class={['break-words hyphens-auto', due.late && 'text-red-800']}>
										Échéance : {due.title}
									</p>
								{/each}
								{#if canPick(person.id, day)}
									<Button
										formaction={post('place')}
										name="cell"
										value="{person.id}|{day.date}"
										aria-label="Placer ici : {person.name}, {longDay(day.date)}"
									>
										Placer ici
									</Button>
								{/if}
							</li>
						{/each}
					</ol>
				</section>
			{/each}
			{#if data.others}
				<p>
					<a href={link({ tous: '1' })} data-sveltekit-reset="false">
						Montrer aussi {data.others > 1 ? `les ${data.others} personnes` : 'la personne'} sans action
					</a>
				</p>
			{/if}
			{#if data.director && data.people.some((person) => person.limited && !person.planned)}
				<p class="text-muted text-sm">
					Quelqu’un n’a aucune heure cette semaine ? Le temps libre vient de son planning, dans {#if canSee(page.data.user?.access ?? '', '/temps')}<a
							href="/temps"
						>
							Temps de travail
						</a>{:else}Temps de travail{/if}.
				</p>
			{/if}
		</div>
	</div>
</Form>
