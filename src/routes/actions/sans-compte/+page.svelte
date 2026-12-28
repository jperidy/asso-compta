<script lang="ts">
	import ActionList from '#lib/components/actions/ActionList.svelte';
	import { task } from '#lib/components/actions/links';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import { waitText } from '#lib/domain/actions';
	import type { ActionView } from '#lib/server/services/team-board';

	let { data } = $props();

	const why = (action: ActionView) =>
		action.status === 'WAIT' ? waitText(action, data.today) : action.risk;
</script>

<PageHeader
	back={['/actions/pilotage', 'Pilotage']}
	title="Personnes sans compte"
	description="Demandez-leur où elles en sont, et notez l’avancement à leur place."
/>

<Card title="À demander maintenant">
	<ActionList
		actions={data.actions}
		empty="Rien à demander pour les deux prochaines semaines."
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
	{#if data.laterCount}
		<p class="text-muted text-sm">
			Et {data.laterCount} pour plus tard, dans <a href="/actions/pilotage">Pilotage</a>.
		</p>
	{/if}
</Card>
