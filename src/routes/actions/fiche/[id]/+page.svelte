<script lang="ts">
	import Attachments from '#lib/components/Attachments.svelte';
	import ActionBadge from '#lib/components/actions/ActionBadge.svelte';
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import Person from '#lib/components/actions/Person.svelte';
	import { backLink, task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { actionNatures, daysBetween, formatEffort, plural, waitText } from '#lib/domain/actions';
	import { capitalize, longDay, shortDay } from '#lib/domain/day-names';
	import { offsetText } from '#lib/domain/team-events';

	let { data } = $props();
	const action = $derived(data.action);
	const base = $derived(`/actions/fiche/${action.id}`);
	const back = $derived(
		backLink(
			action.event
				? [`/actions/projets/${action.event.id}`, action.event.name]
				: ['/actions/pilotage', 'Pilotage']
		)
	);
	const openChildren = $derived(data.children.filter((child) => child.open).length);
	const noticeClass = 'rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950';
</script>

<PageHeader {back} title={action.title}>
	{#if action.canTake}
		<Form action="?/take" class="contents">
			<Button variant={action.canEdit ? 'secondary' : 'primary'}>Je la prends</Button>
		</Form>
	{/if}
	{#if action.canEdit}
		{#if action.open}
			<Button href={task(`${base}/fait`)}>C’est fait</Button>
			{#if action.status !== 'DOING'}
				<Form action="?/start" class="contents">
					<Button variant="secondary">
						{action.status === 'WAIT' ? 'Reprendre' : 'Commencer'}
					</Button>
				</Form>
			{/if}
			<Button href={task(`${base}/attente`)} variant="secondary">
				{action.status === 'WAIT' ? 'Changer la relance' : 'Mettre en attente'}
			</Button>
			{#if action.dueDate}
				<Button href={task(`${base}/reporter`)} variant="secondary">Reporter l’échéance</Button>
			{/if}
			<Button href={task(`${base}/modifier`)} variant="secondary">Modifier</Button>
			<Button href={task(`${base}/annuler`)} variant="danger">Annuler l’action</Button>
		{:else}
			<Form action="?/reopen" class="contents">
				<Button variant="secondary">Rouvrir</Button>
			</Form>
		{/if}
	{/if}
</PageHeader>

{#if action.parent}
	<p>Sous-action de <a href="/actions/fiche/{action.parent.id}">{action.parent.title}</a></p>
{/if}
{#if action.status === 'WAIT'}
	<p class={noticeClass}>{capitalize(waitText(action, data.today))}.</p>
{:else if action.status === 'CANCELLED'}
	<div class={noticeClass}>
		<p><strong>Annulée :</strong> {action.cancelReason}</p>
		{#if action.canWaive}
			<Form action="?/waive">
				<p>Elle était indispensable à son projet, qui reste à surveiller.</p>
				<div><Button variant="secondary">Le projet peut s’en passer</Button></div>
			</Form>
		{/if}
	</div>
{:else if action.late}
	<p class={noticeClass}><strong>En retard :</strong> {action.lateText}</p>
{:else if action.risk}
	<p class={noticeClass}><strong>Risque de retard :</strong> {action.risk}.</p>
{/if}
{#if action.blockers.length && action.open}
	<div class={noticeClass}>
		<p>Cette action attend la fin de :</p>
		<ul class="list-disc pl-5">
			{#each action.blockers as blocker (blocker.id)}
				<li>
					<a href="/actions/fiche/{blocker.id}">{blocker.title}</a>{blocker.dueDate
						? `, prévue le ${shortDay(blocker.dueDate)}`
						: ', sans date'}{action.dueDate && blocker.dueDate > action.dueDate
						? ' : après l’échéance de cette action'
						: ''}
				</li>
			{/each}
		</ul>
	</div>
{/if}
{#if action.calledOff.length && action.open}
	<div class={noticeClass}>
		<p>Elle attendait une action annulée :</p>
		<ul class="list-disc pl-5">
			{#each action.calledOff as one (one.id)}
				<li><a href="/actions/fiche/{one.id}">{one.title}</a></li>
			{/each}
		</ul>
		<p>Si elle peut se faire sans, retirez cette attente dans « Modifier ».</p>
	</div>
{/if}

{#snippet row(label: string, value: string)}
	<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
		<dt class="text-muted text-sm sm:text-base">{label}</dt>
		<dd>{value}</dd>
	</div>
{/snippet}

<Card title="L’essentiel">
	<dl class="divide-line divide-y">
		<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
			<dt class="text-muted text-sm sm:text-base">Statut</dt>
			<dd><ActionBadge {action} /></dd>
		</div>
		<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
			<dt class="text-muted text-sm sm:text-base">Responsable</dt>
			<dd class="flex flex-col items-start gap-2">
				<Person person={action.responsible} />
				{#if action.relay}
					<p class="text-muted text-sm">
						Sans compte : {action.relay} note l’avancement à sa place.
					</p>
					{#if action.contact || (action.canEdit && action.open)}
						<div class="flex flex-wrap items-center gap-3">
							{#if action.contact}
								<a href="mailto:{action.contact}?subject={encodeURIComponent(action.title)}">
									Écrire à {action.responsible?.name}
								</a>
							{/if}
							{#if action.canEdit && action.open}
								<Form action="?/chased">
									<Button variant="secondary">Noter une relance</Button>
								</Form>
							{/if}
						</div>
					{/if}
				{/if}
				{#if action.proposed && !action.responsible}
					<p>
						Proposition : {action.proposed.name}{action.canConfirm
							? ''
							: ', à valider par la direction'}
					</p>
					{#if action.canConfirm}
						<Form action="?/confirm">
							<Button variant="secondary">Valider cette personne</Button>
						</Form>
					{/if}
				{/if}
			</dd>
		</div>
		<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
			<dt class="text-muted text-sm sm:text-base">Échéance</dt>
			<dd>
				{capitalize(longDay(action.dueDate))}{action.event && action.dueDate
					? ` (${offsetText(daysBetween(action.event.startDate, action.dueDate))})`
					: ''}
				{#if action.dueMoves}
					<p class="text-muted text-sm">
						Reportée {action.dueMoves} fois, prévue au départ le {shortDay(action.firstDueDate)}
					</p>
				{/if}
			</dd>
		</div>
		{#if action.status === 'DONE'}{@render row('Faite le', longDay(action.doneDate))}{/if}
		{@render row(
			'Durée estimée',
			`${formatEffort(action.estimatedMinutes)}${action.firstEstimatedMinutes ? ` (${formatEffort(action.firstEstimatedMinutes)} au départ)` : ''}${action.spentMinutes ? `, faite en ${formatEffort(action.spentMinutes)}` : ''}`
		)}
		{@render row('Nature', actionNatures[action.nature])}
		{#if action.event}
			<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
				<dt class="text-muted text-sm sm:text-base">Projet</dt>
				<dd>
					<a href="/actions/projets/{action.event.id}">{action.event.name}</a>,
					{action.afterEvent
						? 'à faire après'
						: action.required
							? 'indispensable, à faire avant'
							: 'utile, à faire avant'}
				</dd>
			</div>
		{/if}
		{#if data.equipment.length}
			<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
				<dt class="text-muted text-sm sm:text-base">Matériel</dt>
				<dd>
					{#snippet names()}
						<ul>
							{#each data.equipment as item, index (index)}
								<li>
									{#if item.id}<a href="/inventaire/{item.id}">
											{item.name}
										</a>{:else}{item.name}{/if}{item.done ? ' : fait' : ''}
								</li>
							{/each}
						</ul>
					{/snippet}
					{#if data.equipmentDone}
						<p><strong>{data.equipmentDone} sur {data.equipment.length}</strong> déjà faits</p>
					{/if}
					{#if data.wholeGroups.length}<p>{data.wholeGroups.join(', ')}</p>{/if}
					{#if data.equipment.length > 5 || data.wholeGroups.length}
						<details>
							<summary class="text-primary-dark cursor-pointer underline">
								{data.equipment.length} matériels concernés
							</summary>
							{@render names()}
						</details>
					{:else}
						{@render names()}
					{/if}
				</dd>
			</div>
		{/if}
		{#if data.waiting.length}
			<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
				<dt class="text-muted text-sm sm:text-base">Attendue par</dt>
				<dd>
					<ul>
						{#each data.waiting as one (one.id)}
							<li>
								<a href="/actions/fiche/{one.id}">{one.title}</a>, {one.dueDate
									? `pour le ${shortDay(one.dueDate)}`
									: 'sans date'}{one.responsible ? `, ${one.responsible}` : ''}
							</li>
						{/each}
					</ul>
				</dd>
			</div>
		{/if}
		{#if action.repetition}
			{@render row('Répétition', action.repetition)}
		{/if}
		<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
			<dt class="text-muted text-sm sm:text-base">Personnes informées</dt>
			<dd class="flex flex-wrap gap-x-4 gap-y-2">
				{#each data.watchers as person (person.id)}<Person {person} />{:else}Personne{/each}
			</dd>
		</div>
		{#if data.description}
			<div class="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
				<dt class="text-muted text-sm sm:text-base">Description</dt>
				<dd class="whitespace-pre-line">{data.description}</dd>
			</div>
		{/if}
	</dl>
</Card>

{#if data.documents.length || data.otherDocuments.length || action.canEdit}
	<Card title="Documents de départ">
		{#if data.documents.length || !data.otherDocuments.length}
			<Attachments attachments={data.documents} readonly empty="Aucun document." />
		{/if}
		{#each data.otherDocuments as source (source.id)}
			<p>De l’action <a href="/actions/fiche/{source.id}">{source.title}</a> :</p>
			<Attachments attachments={source.documents} readonly />
		{/each}
		{#if action.canEdit}
			<div>
				<Button href={task(`${base}/documents`)} variant="secondary">
					{data.documents.length ? 'Ajouter ou retirer un document' : 'Ajouter un document'}
				</Button>
			</div>
		{/if}
	</Card>
{/if}

{#if action.seesTime || data.mayPlace}
	<Card title="Travail placé">
		{#if action.slots.length}
			<ul class="divide-line divide-y">
				{#each action.slots as slot (slot.date)}
					<li class="flex justify-between gap-3 py-2">
						<span>{capitalize(longDay(slot.date))}</span>
						<span>
							{#if slot.misplaced}<strong class="text-red-800">À replacer :</strong>{/if}
							<strong>{formatEffort(slot.minutes)}</strong>
							{#if data.movable.includes(slot.date)}
								<a
									class="text-primary-dark ml-3 underline"
									href={task(`${base}/reporter?du=${slot.date}`)}
									aria-label="Déplacer le travail du {longDay(slot.date)}"
								>
									Déplacer
								</a>
							{/if}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-muted">Aucune journée réservée pour cette action.</p>
		{/if}
		{#if action.minutesLeft}
			<p>Reste {formatEffort(action.minutesLeft)} à placer.</p>
		{/if}
		{#if data.mayPlace}
			<div>
				<Button href="/actions/planning?placer={action.id}" variant="secondary">
					Placer dans une journée
				</Button>
			</div>
		{/if}
	</Card>
{/if}

{#if !action.parent}
	<Card
		title="Sous-actions"
		description={openChildren && action.open
			? `${plural(openChildren, 'sous-action')} à finir avant de terminer l’action.`
			: undefined}
	>
		<ActionList actions={data.children} empty="Aucune sous-action." />
		{#if action.canEdit && action.open}
			<div>
				<Button href={task(`/actions/nouvelle?parent=${action.id}`)} variant="secondary">
					Ajouter une sous-action
				</Button>
			</div>
		{/if}
	</Card>
{/if}

<Card title="Suivi">
	{#if data.contributes}
		<div><Button href={task(`${base}/note`)} variant="secondary">Ajouter une note</Button></div>
	{/if}
	<ul class="divide-line divide-y">
		{#each data.notes as entry (entry.id)}
			<li class="py-2.5">
				<p class="whitespace-pre-line">{entry.text}</p>
				<p class="text-muted text-sm">
					{entry.authorName || 'Application'}, le {entry.at.toLocaleDateString('fr-FR', {
						timeZone: 'Europe/Paris'
					})}
				</p>
			</li>
		{/each}
	</ul>
</Card>
