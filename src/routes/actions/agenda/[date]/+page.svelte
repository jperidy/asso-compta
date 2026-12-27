<script lang="ts">
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import DayMarks from '#lib/components/actions/DayMarks.svelte';
	import { backLink, task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEffort } from '#lib/domain/actions';
	import { capitalize, fullDay } from '#lib/domain/day-names';

	let { data } = $props();
	const minutes = $derived(new Map(data.work.map((one) => [one.action.id, one.minutes])));
</script>

<PageHeader
	back={backLink([`/actions/agenda?mois=${data.date.slice(0, 7)}`, 'Agenda'])}
	title={capitalize(fullDay(data.date))}
>
	{#if data.contributes}
		<Button href={task(`/actions/nouvelle?date=${data.date}`)}>
			Ajouter une action pour ce jour
		</Button>
	{/if}
</PageHeader>

{#if data.holiday || data.school}
	<div><DayMarks holiday={data.holiday} school={data.school} /></div>
{/if}
{#if data.events.length}
	<Card title="Événements">
		<ul class="divide-line divide-y">
			{#each data.events as event (event.id)}
				<li class="py-2.5"><a href={task(`/actions/evenements/${event.id}`)}>{event.name}</a></li>
			{/each}
		</ul>
	</Card>
{/if}
<Card title="Échéances"><ActionList actions={data.due} empty="Aucune." /></Card>
<Card title="Travail placé ce jour">
	<ActionList
		actions={data.work.map((one) => one.action)}
		empty="Aucun."
		more={(action) => `${formatEffort(minutes.get(action.id) ?? 0)} ce jour-là`}
	/>
</Card>
{#if data.coming.length}
	<Card title="Répétitions à venir">
		<ul class="divide-line divide-y">
			{#each data.coming as one (one.id)}
				<li class="py-2.5"><a href={task(`/actions/fiche/${one.id}`)}>{one.title}</a></li>
			{/each}
		</ul>
	</Card>
{/if}
