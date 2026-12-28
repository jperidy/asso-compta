<script lang="ts">
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { page } from '$app/state';
	import DayMarks from '#lib/components/actions/DayMarks.svelte';
	import KindMark from '#lib/components/actions/KindMark.svelte';
	import { kindMarks } from '#lib/components/actions/marks';
	import { task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import FilterForm from '#lib/components/ui/FilterForm.svelte';
	import FilterSelect from '#lib/components/ui/FilterSelect.svelte';
	import { checkChip, kindChip } from '#lib/components/ui/styles';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEffort } from '#lib/domain/actions';
	import { addMonths } from '#lib/domain/repetition';
	import { capitalize, longDay, monthName, shortDay } from '#lib/domain/day-names';
	import { schoolZones } from '#lib/domain/school-holidays';

	let { data } = $props();
	const filters = $derived(data.filters);

	const link = (month: string) => {
		const query = new SvelteURLSearchParams(page.url.search);
		query.set('mois', month);
		return `/actions/agenda?${query}`;
	};
	const shift = (months: number) => link(addMonths(`${data.month}-01`, months).slice(0, 7));
	const perDay = 4;
</script>

<PageHeader
	title="Agenda de l’équipe"
	description="Événements et échéances de tout le monde. Choisir une personne montre ses actions et celles dont elle est informée."
>
	{#if data.contributes}<Button href={task('/actions/nouvelle')}>Nouvelle action</Button>{/if}
</PageHeader>

<FilterForm submit="Afficher">
	<input type="hidden" name="choix" value="1" />
	<input type="hidden" name="mois" value={data.month} />
	<FilterSelect
		label="Personne"
		name="personne"
		value={filters.person}
		options={[
			['', 'Tout le monde'],
			...data.people.map((p): [number, string] => [p.id, p.name]),
			['aucune', 'Sans responsable']
		]}
	/>
	<fieldset>
		<legend class="mb-1 text-sm font-medium">Montrer</legend>
		<div class="flex flex-wrap gap-2">
			<label class={checkChip}>
				<input type="radio" name="montrer" value="" checked={!filters.kind} /> Tout
			</label>
			<!-- Also the key to the signs and colours of the calendar -->
			{#each Object.entries(kindMarks) as [kind, { name, sign, colour }] (kind)}
				{@const value = kind === 'EVENT' ? 'evenements' : kind}
				<label class={[kindChip, colour]}>
					<input type="radio" name="montrer" {value} checked={filters.kind === value} />
					<span aria-hidden="true">{sign}</span>
					{name}
				</label>
			{/each}
			<label class={[checkChip, 'sm:ml-4']}>
				<input type="checkbox" name="travail" checked={filters.work} /> Travail placé
			</label>
		</div>
	</fieldset>
	<fieldset>
		<legend class="mb-1 text-sm font-medium">Vacances scolaires</legend>
		<div class="flex flex-wrap gap-2">
			{#each schoolZones as zone (zone)}
				<label class={checkChip}>
					<input type="checkbox" name="zone" value={zone} checked={filters.zones.includes(zone)} />
					Zone {zone}
				</label>
			{/each}
		</div>
	</fieldset>
</FilterForm>

<nav aria-label="Mois affiché" class="flex flex-wrap items-center gap-2">
	<Button href={shift(-1)} variant="secondary" aria-label="Mois précédent">‹</Button>
	<Button href={link(data.today.slice(0, 7))} variant="secondary">Aujourd’hui</Button>
	<Button href={shift(1)} variant="secondary" aria-label="Mois suivant">›</Button>
	<h2>{capitalize(monthName(`${data.month}-01`))}</h2>
</nav>

{#if data.school.length}
	<!-- The grid says it on each day; a phone only shows the days with something to do -->
	<ul class="text-sm text-emerald-900 md:hidden">
		{#each data.school as one (one.id)}
			<li>{one.label}, {one.zones} : du {shortDay(one.startDate)} au {shortDay(one.endDate)}</li>
		{/each}
	</ul>
{/if}

<div>
	<div
		class="text-muted hidden grid-cols-7 gap-1 pb-1 text-sm font-semibold md:grid"
		aria-hidden="true"
	>
		{#each ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'] as name (name)}
			<span class="px-2">{name}</span>
		{/each}
	</div>
	<ol class="grid gap-1 md:grid-cols-7">
		{#each data.weeks.flat() as day, index (index)}
			{#if day}
				<li
					class={[
						'border-line min-w-0 flex-col gap-1 rounded-lg border bg-white p-2 md:flex md:min-h-28',
						// On a phone, only the days with something to say
						day.items.length || day.holiday || day.date === data.today ? 'flex' : 'hidden',
						index % 7 > 4 && 'md:bg-slate-50',
						day.date === data.today && 'outline-primary outline-2'
					]}
					aria-current={day.date === data.today ? 'date' : undefined}
				>
					<a href="/actions/agenda/{day.date}" class="self-start font-semibold">
						<span class="hidden md:inline" aria-hidden="true">{Number(day.date.slice(8))}</span>
						<span class="md:sr-only">{capitalize(longDay(day.date))}</span>
					</a>
					<DayMarks holiday={day.holiday} school={day.school} />
					{#if day.items.length}
						<ul class="flex flex-col gap-1">
							{#each day.items.slice(0, perDay) as item (item.key)}
								<li>
									<a
										href={task(item.href)}
										class="block rounded px-1.5 py-1 text-sm break-words no-underline hover:underline {kindMarks[
											item.nature
										].colour}"
									>
										<KindMark kind={item.nature} />
										{#if item.minutes}<strong>
												{formatEffort(item.minutes)}<span class="sr-only"> de travail placé</span>
											</strong>{/if}
										{item.text}{#if item.state}<strong
												class={item.state === 'en retard' ? 'text-red-800' : ''}
											>
												, {item.state}
											</strong>{/if}
									</a>
								</li>
							{/each}
						</ul>
						{#if day.items.length > perDay}
							<a href="/actions/agenda/{day.date}" class="text-sm">
								et {day.items.length - perDay} de plus<span class="sr-only">
									le {longDay(day.date)}
								</span>
							</a>
						{/if}
					{/if}
				</li>
			{:else}
				<li class="hidden md:block" aria-hidden="true"></li>
			{/if}
		{/each}
	</ol>
	<p class="text-muted mt-3 text-sm md:hidden">
		Seuls les jours où il se passe quelque chose sont affichés.
	</p>
</div>
