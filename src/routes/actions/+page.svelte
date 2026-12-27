<script lang="ts">
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import DayMarks from '#lib/components/actions/DayMarks.svelte';
	import WeekNav from '#lib/components/actions/WeekNav.svelte';
	import { task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { formatEffort, waitText } from '#lib/domain/actions';
	import { capitalize, longDay, shortDay } from '#lib/domain/day-names';
	import { absences, type Absence } from '#lib/domain/worktime';
	import type { ActionView } from '#lib/server/services/team-board';

	let { data } = $props();

	const why = (action: ActionView) =>
		action.status === 'WAIT' ? waitText(action, data.today) : action.risk;
	const busy = (day: (typeof data.days)[number]) =>
		day.events.length + day.blocks.length + day.coming.length + day.slots.length + day.due.length >
		0;
	const planned = (day: (typeof data.days)[number]) =>
		day.absence
			? absences[day.absence as Absence]
			: day.plannedMinutes
				? `${formatEffort(day.plannedMinutes)} prévues`
				: 'Pas de travail prévu';
</script>

<PageHeader
	title="Mon agenda"
	description="Ce que vous avez à faire, et ce dont on vous tient informé·e."
>
	{#if data.contributes}<Button href={task('/actions/nouvelle')}>Nouvelle action</Button>{/if}
	<Button href="/actions/resume" variant="secondary">Résumé de la semaine</Button>
</PageHeader>

{#if data.pressing.length}
	<Card title="À faire maintenant">
		<ActionList actions={data.pressing} more={why}>
			{#snippet buttons(action)}
				{#if action.canEdit}
					<span class="flex flex-wrap gap-2">
						{#if action.status === 'WAIT'}
							<Button
								href={task(`/actions/fiche/${action.id}/attente`)}
								variant="secondary"
								aria-label="Changer la relance : {action.title}"
							>
								Changer la relance
							</Button>
						{/if}
						<Button
							href={task(`/actions/fiche/${action.id}/fait`)}
							variant="secondary"
							aria-label="C’est fait : {action.title}"
						>
							C’est fait
						</Button>
					</span>
				{/if}
			{/snippet}
		</ActionList>
	</Card>
{/if}

{#if data.relayed.length}
	<Card
		title="À suivre pour les personnes sans compte"
		description="Demandez-leur où elles en sont, et notez l’avancement à leur place."
	>
		<ActionList
			actions={data.relayed}
			more={(action) => [action.responsible?.name, why(action)].filter(Boolean).join(', ')}
		>
			{#snippet buttons(action)}
				{#if action.contact}
					<a
						href="mailto:{action.contact}?subject={encodeURIComponent(action.title)}"
						aria-label="Écrire à {action.responsible?.name} : {action.title}"
					>
						Écrire
					</a>
				{/if}
				<Button
					href={task(`/actions/fiche/${action.id}/fait`)}
					variant="secondary"
					aria-label="C’est fait : {action.title}"
				>
					C’est fait
				</Button>
			{/snippet}
		</ActionList>
	</Card>
{/if}

<div class="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
	<Card title="Ma semaine">
		<WeekNav week={data.week} today={data.today} path="/actions" />
		<ol class="divide-line divide-y">
			{#each data.days as day (day.date)}
				<li
					class={[
						'flex-col gap-2 py-3 sm:flex sm:flex-row',
						// On a phone, only the days with something to say
						busy(day) || day.date === data.today ? 'flex' : 'hidden',
						day.date === data.today && 'bg-primary-soft -mx-3 rounded-lg px-3'
					]}
					aria-current={day.date === data.today ? 'date' : undefined}
				>
					<div class="shrink-0 sm:w-40">
						<p class="font-semibold">{capitalize(longDay(day.date))}</p>
						{#if day.worktime}<p class="text-muted text-sm">{planned(day)}</p>{/if}
						<DayMarks holiday={day.holiday} school={day.school} />
					</div>
					<ul class="flex min-w-0 flex-1 flex-col gap-1.5">
						{#each day.events as event (event.id)}
							<li><a href="/actions/evenements/{event.id}">Événement : {event.name}</a></li>
						{/each}
						{#each day.blocks as block (block.id)}
							<li><strong>{formatEffort(block.minutes)}</strong> {block.label}, réservé</li>
						{/each}
						{#each day.slots as slot (slot.id)}
							<li>
								<strong>{formatEffort(slot.minutes)}</strong>
								<a href={task(`/actions/fiche/${slot.id}`)}>{slot.title}</a>
							</li>
						{/each}
						{#each day.coming as one (one.id)}
							<li class="text-muted">
								<span aria-hidden="true">↻</span>
								{formatEffort(one.minutes)}
								{one.title}, à venir
							</li>
						{/each}
						{#each day.due as due (due.id)}
							<li class={due.late ? 'text-red-800' : ''}>
								{due.open ? 'Échéance' : 'Faite'} :
								<a href={task(`/actions/fiche/${due.id}`)}>{due.title}</a>
							</li>
						{/each}
						{#if !busy(day)}
							<li class="text-muted text-sm">Rien de prévu</li>
						{/if}
					</ul>
				</li>
			{/each}
		</ol>
		<p class="text-muted text-sm sm:hidden">Les jours où rien n’est prévu ne sont pas affichés.</p>
	</Card>

	<div class="flex flex-col gap-6">
		<Card title="À placer dans mes journées">
			{#if data.toPlace.length}
				<ul class="divide-line divide-y">
					{#each data.toPlace as action (action.id)}
						<li class="py-2.5">
							<a href={task(`/actions/fiche/${action.id}`)}>{action.title}</a>
							<p class="text-muted text-sm">
								Reste {formatEffort(action.minutesLeft)}, {action.dueDate
									? `pour le ${shortDay(action.dueDate)}`
									: 'sans date'}{action.late ? ', en retard' : ''}
							</p>
						</li>
					{/each}
				</ul>
				{#if data.contributes}
					<div>
						<Button href="/actions/planning" variant="secondary">Placer dans mes journées</Button>
					</div>
				{/if}
			{:else}
				<p class="text-muted">Tout est placé pour les 60 prochains jours.</p>
			{/if}
			<p>
				<a href="/actions/pilotage?responsable={data.memberId}">
					Toutes mes actions
				</a>{data.laterCount ? `, dont ${data.laterCount} pour plus tard` : ''}
			</p>
		</Card>
		<Card title="Je suis informé·e">
			<ActionList actions={data.watched.slice(0, 5)} empty="Aucune action suivie." />
			{#if data.watched.length > 5}
				<p class="text-muted text-sm">Et {data.watched.length - 5} autre(s).</p>
			{/if}
		</Card>
	</div>
</div>
