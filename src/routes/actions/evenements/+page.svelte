<script lang="ts">
	import Segments from '#lib/components/actions/Segments.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { daysBetween, plural } from '#lib/domain/actions';
	import { fullDay } from '#lib/domain/day-names';
	import { eventDates, eventStates } from '#lib/domain/team-events';

	let { data } = $props();

	const away = (date: string) => {
		const days = daysBetween(data.today, date);
		return days > 0
			? `dans ${plural(days, 'jour')}`
			: days
				? `il y a ${plural(-days, 'jour')}`
				: 'aujourd’hui';
	};
</script>

<PageHeader
	title="Événements"
	description="Pour chaque événement : ce qui doit être fait avant est-il fait, et dans les temps ?"
>
	{#if data.director}<Button href="/actions/evenements/nouveau">Nouvel événement</Button>{/if}
</PageHeader>

{#if !data.coming.length}
	<Card>
		<p>
			Aucun événement à venir.{data.director
				? ' Créez-en un : un modèle ou une édition passée prépare la liste des actions.'
				: ''}
		</p>
	</Card>
{/if}

<ul class="grid items-start gap-4 sm:grid-cols-2">
	{#each data.coming as event (event.id)}
		<li class="border-line shadow-card flex flex-col gap-3 rounded-2xl border bg-white p-5">
			<div class="flex flex-wrap items-start justify-between gap-2">
				<h2><a href="/actions/evenements/{event.id}">{event.name}</a></h2>
				<Badge tone={eventStates[event.state].tone} text={eventStates[event.state].label} />
			</div>
			<p class="text-muted text-sm">{eventDates(event)}, {away(event.startDate)}</p>
			<Segments actions={event.actions} />
			{#if event.total}
				<p>
					{plural(event.done, 'action faite', 'actions faites')} sur {event.total} avant l’événement
				</p>
			{/if}
			{#if event.concerns.length}
				<ul class="list-disc pl-5 text-sm">
					{#each event.concerns.slice(0, 3) as concern, index (index)}<li>{concern}</li>{/each}
					{#if event.concerns.length > 3}
						<li>
							<a href="/actions/evenements/{event.id}">Et {event.concerns.length - 3} de plus</a>
						</li>
					{/if}
				</ul>
			{/if}
		</li>
	{/each}
</ul>

{#if data.past.length}
	<Card title="Terminés et annulés">
		<ul class="divide-line divide-y">
			{#each data.past as event (event.id)}
				<li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
					<div>
						<a href="/actions/evenements/{event.id}" class="font-medium">{event.name}</a>
						<p class="text-muted text-sm">{fullDay(event.startDate)}</p>
					</div>
					<Badge text={eventStates[event.state].label} />
				</li>
			{/each}
		</ul>
	</Card>
{/if}
