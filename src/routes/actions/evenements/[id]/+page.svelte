<script lang="ts">
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import EventTimeline from '#lib/components/actions/EventTimeline.svelte';
	import { backLink, task } from '#lib/components/actions/links';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { plural } from '#lib/domain/actions';
	import { eventDates, eventStates } from '#lib/domain/team-events';

	let { data } = $props();
	const event = $derived(data.event);
	const base = $derived(`/actions/evenements/${event.id}`);
</script>

<PageHeader
	back={backLink(['/actions/evenements', 'Événements'])}
	title={event.name}
	description="{eventDates(event)}. Responsable : {data.responsible?.name ?? 'personne'}."
>
	{#if data.mayClose}<Button href="{base}/clore">Clore l’événement</Button>{/if}
	{#if data.mayRepeat}
		<Button href="/actions/evenements/nouveau?reprendre={event.id}">
			Préparer la prochaine édition
		</Button>
	{/if}
	{#if data.mayAdd}
		<Button
			href={task(`/actions/nouvelle?evenement=${event.id}`)}
			variant={data.mayClose ? 'secondary' : 'primary'}
		>
			Ajouter une action
		</Button>
	{/if}
	{#if data.mayManage}
		<Button href="{base}/modifier" variant="secondary">Modifier</Button>
		<Button href="{base}/annuler" variant="danger">Annuler l’événement</Button>
	{/if}
</PageHeader>

<Card title="Où en est-on ?">
	<p class="flex flex-wrap items-center gap-3">
		<Badge tone={eventStates[data.state].tone} text={eventStates[data.state].label} />
		{#if data.before.length}
			<strong>
				{plural(data.done, 'action faite', 'actions faites')} sur {data.before.length} avant l’événement
			</strong>
		{/if}
	</p>
	{#if event.cancelReason}<p>Annulé : {event.cancelReason}</p>{/if}
	{#if event.closedOn}
		<p class="whitespace-pre-line"><strong>À garder :</strong> {event.keepNote || 'rien noté'}</p>
		<p class="whitespace-pre-line">
			<strong>À changer :</strong>
			{event.changeNote || 'rien noté'}
		</p>
	{/if}
	{#if data.concerns.length}
		<ul class="list-disc pl-5">
			{#each data.concerns as concern (concern.actionId)}
				<li class={concern.serious ? 'text-red-800' : ''}>
					{#if concern.serious}<strong>Bloquant :</strong>{/if}
					<a href={task(`/actions/fiche/${concern.actionId}`)}>{concern.text}</a>
				</li>
			{/each}
		</ul>
	{/if}
	{#if data.dropped.length}
		<p>Indispensables mais annulées :</p>
		<ul class="list-disc pl-5">
			{#each data.dropped as action (action.id)}
				<li>
					<a href={task(`/actions/fiche/${action.id}`)}>{action.title}</a> ({action.cancelReason})
				</li>
			{/each}
		</ul>
	{/if}
</Card>

<Card title="Avant l’événement">
	{#if data.before.length}
		<EventTimeline actions={data.before} today={data.today} eventDate={event.startDate} />
	{:else}
		<p class="text-muted">Aucune action pour le moment.</p>
	{/if}
</Card>

{#if data.after.length}
	<Card title="Après l’événement"><ActionList actions={data.after} /></Card>
{/if}
